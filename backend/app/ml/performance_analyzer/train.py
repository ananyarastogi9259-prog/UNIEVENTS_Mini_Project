"""Fit and save a performance model only when real completed-event history is sufficient."""
from __future__ import annotations
import os
from pathlib import Path
import joblib
import numpy as np
from sqlalchemy import func, select
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split
from app.core.config import get_settings
from app.db import get_session_factory
from app.ml.performance_analyzer.service import _features
from app.models.entities import Attendance, AttendanceStatus, Event, EventStatus, Feedback, Registration, RegistrationStatus

def main():
    settings=get_settings()
    with get_session_factory()() as db:
        events=db.scalars(select(Event).where(Event.status==EventStatus.COMPLETED).order_by(Event.start_at)).all()
        rows=[]
        for event in events:
            count=db.scalar(select(func.count()).select_from(Registration).where(Registration.event_id==event.id,Registration.status==RegistrationStatus.REGISTERED)) or 0
            attendance=db.scalar(select(func.count()).select_from(Attendance).join(Registration,Registration.id==Attendance.registration_id).where(Registration.event_id==event.id,Attendance.status.in_([AttendanceStatus.PRESENT,AttendanceStatus.LATE]))) or 0
            rating=db.scalar(select(func.avg(Feedback.rating)).where(Feedback.event_id==event.id)) or 0
            rows.append({"event_id":event.id,"capacity":event.capacity,"category_id":str(event.category_id),"event_type":event.event_type.value,"start_at":event.start_at,"end_at":event.end_at,"registrations":count,"attendance":attendance,"average_rating":float(rating),"capacity_utilization":count/max(event.capacity,1)})
    if len(rows)<settings.ml_min_history:
        raise SystemExit(f"Need {settings.ml_min_history} persisted completed events; found {len(rows)}. No model saved.")
    categories={v:i for i,v in enumerate(sorted({str(r["category_id"]) for r in rows}))}
    x=_features(rows,categories); y=np.asarray([r["registrations"] for r in rows],dtype=float)
    x_train,x_test,y_train,y_test=train_test_split(x,y,test_size=.25,random_state=17)
    evaluation_model=RandomForestRegressor(n_estimators=100,random_state=17,min_samples_leaf=2).fit(x_train,y_train)
    predictions=evaluation_model.predict(x_test)
    metrics={"mae":float(mean_absolute_error(y_test,predictions)),"rmse":float(np.sqrt(mean_squared_error(y_test,predictions))),"r2":float(r2_score(y_test,predictions)) if len(y_test)>1 else None,"test_sample_count":len(y_test)}
    model=RandomForestRegressor(n_estimators=100,random_state=17,min_samples_leaf=2).fit(x,y)
    output=Path(os.getenv("PERFORMANCE_MODEL_PATH","ml/saved_models/performance_rf.joblib")); output.parent.mkdir(parents=True,exist_ok=True)
    joblib.dump({"model":model,"category_codes":categories,"feature_names":["capacity","category_code","event_type","start_month","weekday","duration_hours"],"history_count":len(rows),"evaluation":metrics},output)
    print({"model_path":str(output),"history_count":len(rows),"evaluation":metrics})

if __name__=="__main__": main()

