import type { LoginResponse } from '../types.ts'
import client from './client.ts'

export async function login(email: string, password: string): Promise<LoginResponse> {
  const { data } = await client.post<LoginResponse>('/auth/login', { email, password })
  return data
}
