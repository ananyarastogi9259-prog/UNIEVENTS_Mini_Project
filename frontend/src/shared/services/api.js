import axios from 'axios'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1',
  timeout: 45000,
  headers: { 'Content-Type': 'application/json' },
})

let accessToken = null
let unauthorizedHandler = null
export function setAccessToken(token) { accessToken = token }
export function setUnauthorizedHandler(handler) { unauthorizedHandler = handler }

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  return config
})
api.interceptors.response.use(
  (response) => response.data?.success === true ? response.data.data : response.data,
  (error) => {
    const status = error.response?.status
    const message = error.response?.data?.message || error.response?.data?.detail || error.message || 'Something went wrong.'
    if (status === 401) unauthorizedHandler?.()
    return Promise.reject(new Error(message))
  },
)

export const queryString = (params = {}) => Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ''))
