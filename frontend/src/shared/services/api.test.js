import { afterEach, describe, expect, it } from 'vitest'
import { AxiosError } from 'axios'
import { api, queryString, setAccessToken, setUnauthorizedHandler } from './api.js'

const originalAdapter = api.defaults.adapter
afterEach(() => {
  api.defaults.adapter = originalAdapter
  setAccessToken(null)
  setUnauthorizedHandler(null)
})

describe('shared API client', () => {
  it('unwraps the backend success envelope', async () => {
    api.defaults.adapter = async (config) => ({
      data: { success: true, message: 'Events', data: { items: [{ id: 'e-1' }] } },
      status: 200, statusText: 'OK', headers: {}, config,
    })

    await expect(api.get('/events')).resolves.toEqual({ items: [{ id: 'e-1' }] })
  })

  it('attaches the current Supabase access token to requests', async () => {
    let authorization
    setAccessToken('test-access-token')
    api.defaults.adapter = async (config) => {
      authorization = config.headers.get('Authorization')
      return { data: { success: true, data: { ok: true } }, status: 200, statusText: 'OK', headers: {}, config }
    }

    await api.get('/auth/me')
    expect(authorization).toBe('Bearer test-access-token')
  })

  it('turns API error envelopes into useful errors and handles expired sessions', async () => {
    let handled = false
    setUnauthorizedHandler(() => { handled = true })
    api.defaults.adapter = async (config) => {
      const response = { status: 401, data: { message: 'Session expired' }, headers: {}, config }
      throw new AxiosError('Request failed', 'ERR_BAD_REQUEST', config, null, response)
    }

    await expect(api.get('/auth/me')).rejects.toThrow('Session expired')
    expect(handled).toBe(true)
  })

  it('removes empty query parameters while preserving false and zero', () => {
    expect(queryString({ q: '', page: 0, enabled: false, omit: undefined, missing: null }))
      .toEqual({ page: 0, enabled: false })
  })
})
