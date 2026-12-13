import type { Admin, LoginResponse, MemberEdit, Role, TeamMember, TemporaryPassword } from '../types.ts'
import client from './client.ts'

export async function listTeam() {
  const { data } = await client.get<TeamMember[]>('/admin/users')
  return data
}

export async function addMember(member: { name: string; email: string; role: Role }) {
  const { data } = await client.post<TemporaryPassword>('/admin/users', member)
  return data
}

export async function updateMember(id: number, edit: MemberEdit) {
  const { data } = await client.put<TeamMember>(`/admin/users/${id}`, edit)
  return data
}

export async function resetPassword(id: number) {
  const { data } = await client.post<TemporaryPassword>(`/admin/users/${id}/password-reset`)
  return data
}

export async function updateMyName(name: string) {
  const { data } = await client.put<TeamMember & Admin>('/admin/me', { name })
  return data
}

/** Returns a new session: every other session of this person ends */
export async function changeMyPassword(currentPassword: string, newPassword: string) {
  const { data } = await client.post<LoginResponse>('/admin/me/password', { currentPassword, newPassword })
  return data
}
