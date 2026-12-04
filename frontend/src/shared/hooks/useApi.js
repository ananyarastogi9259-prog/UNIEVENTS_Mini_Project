import { useCallback, useEffect, useState } from 'react'
export function useApi(loader, dependencies=[]) {
  const [data,setData]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState('')
  const refresh=useCallback(async()=>{setLoading(true);setError('');try{const result=await loader();setData(result);return result}catch(e){setError(e.message||'Unable to load this information.');throw e}finally{setLoading(false)}},dependencies)
  useEffect(()=>{refresh().catch(()=>{})},[refresh])
  return {data,loading,error,refresh,setData}
}
