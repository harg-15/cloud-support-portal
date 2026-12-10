import axios from 'axios'
import { clearSession, loadSession } from '../auth/session.ts'
import mockAdapter from './mock.ts'

// Never in a production build: the mock accepts any well-formed token
export const usingMocks = import.meta.env.DEV && import.meta.env.VITE_USE_MOCKS === 'true'

const client = axios.create({
  baseURL: '/api',
  timeout: 30_000,
  ...(usingMocks && { adapter: mockAdapter }),
})

let handleSessionExpired = () => {}

export function onSessionExpired(handler: () => void) {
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
