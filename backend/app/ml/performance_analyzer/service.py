"""Historical clustering and leakage-free regression using persisted event data only."""
from __future__ import annotations
from datetime import datetime
from typing import Any
import numpy as np

def _features(rows: list[dict], category_codes: dict[str,int] | None = None) -> np.ndarray:
    category_codes=category_codes or {}
    result=[]
    for row in rows:
        start=row["start_at"]
        if isinstance(start,str): start=datetime.fromisoformat(start.replace("Z","+00:00"))
        event_type=row.get("event_type","")
        result.append([float(row["capacity"]),float(category_codes.get(str(row.get("category_id")),0)),float({"IN_PERSON":0,"ONLINE":1,"HYBRID":2}.get(str(event_type),0)),float(start.month),float(start.weekday()),float((row["end_at"]-row["start_at"]).total_seconds()/3600) if isinstance(row["end_at"],datetime) else 1.0])
    return np.asarray(result,dtype=float)

def analyze_events(rows: list[dict], future_events: list[dict] | None = None, minimum_history: int = 20) -> dict[str, Any]:
    future_events=future_events or []
    if len(rows)<3:
        return {"history_count":len(rows),"clusters":[],"estimates":[],"evaluation":None,"message":"At least 3 completed events are needed for clustering; no model was trained."}
    clustering=np.array([[r["registrations"],r["attendance"],r["capacity_utilization"],r["average_rating"]] for r in rows],dtype=float)
    try:
        from sklearn.cluster import KMeans
        from sklearn.preprocessing import StandardScaler
        from sklearn.ensemble import RandomForestRegressor
        from sklearn.model_selection import train_test_split
        from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
        labels=KMeans(n_clusters=min(3,len(rows)),random_state=17,n_init=10).fit_predict(StandardScaler().fit_transform(clustering))
        clusters=[{"event_id":str(rows[i]["event_id"]),"cluster":int(labels[i])} for i in range(len(rows))]
        if len(rows)<minimum_history:
            return {"history_count":len(rows),"clusters":clusters,"estimates":[],"evaluation":None,"message":f"Clustering uses {len(rows)} real historical events. Regression requires {minimum_history}; no estimate was produced."}
        categories={v:i for i,v in enumerate(sorted({str(r.get("category_id")) for r in rows+future_events}))}
        x=_features(rows,categories); y=np.asarray([float(r["registrations"]) for r in rows])
        x_train,x_test,y_train,y_test=train_test_split(x,y,test_size=0.25,random_state=17)
        model=RandomForestRegressor(n_estimators=100,random_state=17,min_samples_leaf=2)
        model.fit(x_train,y_train)
        preds=model.predict(x_test)
        evaluation={"mae":float(mean_absolute_error(y_test,preds)),"rmse":float(np.sqrt(mean_squared_error(y_test,preds))),"r2":float(r2_score(y_test,preds)) if len(y_test)>1 else None,"test_sample_count":len(y_test),"feature_names":["capacity","category_code","event_type","start_month","weekday","duration_hours"]}
        model.fit(x,y)
        future_x=_features(future_events,categories) if future_events else np.empty((0,x.shape[1]))
        predictions=model.predict(future_x) if len(future_events) else []
        estimates=[{"event_id":str(event["event_id"]),"estimated_registrations":max(0,min(int(event["capacity"]),round(float(pred))))} for event,pred in zip(future_events,predictions)]
        message="Regression trained on persisted completed events; evaluation uses a held-out sample. Estimates use only event attributes available before the event." if estimates else "Regression evaluated on a held-out sample of persisted completed events; no eligible upcoming event was available for estimates."
        return {"history_count":len(rows),"clusters":clusters,"estimates":estimates,"evaluation":evaluation,"message":message}
    except ImportError:
        return {"history_count":len(rows),"clusters":[],"estimates":[],"evaluation":None,"message":"scikit-learn is not installed; no model was trained."}
