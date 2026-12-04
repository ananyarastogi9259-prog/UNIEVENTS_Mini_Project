import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../shared/context/AuthContext.jsx'
import { LoadingScreen } from '../shared/components/States.jsx'

export function RequireAuth(){const {user,loading}=useAuth();const location=useLocation();if(loading)return <LoadingScreen label="Checking your session"/>;return user?<Outlet/>:<Navigate to="/signin" replace state={{from:location}}/>}
export function RequireRole({role}){const {user}=useAuth();return user?.role===role?<Outlet/>:<Navigate to={user?.role?`/${user.role.toLowerCase()}`:'/signin'} replace/>}
