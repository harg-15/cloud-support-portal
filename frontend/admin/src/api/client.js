import axios from 'axios'
import { clearSession, loadSession } from '../auth/session.js'

const client = axios.create({
  baseURL: '/api',
  timeout: 30_000,
})

let handleSessionExpired = () => {}

export function onSessionExpired(handler) {
  handleSessionExpired = handler
}

client.interceptors.request.use((config) => {
  const token = loadSession()?.token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && error.config?.url?.startsWith('/admin/')) {
      clearSession()
      handleSessionExpired()
    }
    return Promise.reject(error)
  },
)

export default client
