import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Lock, Mail } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useAuth } from '../context/AuthContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import { LoadingScreen } from '../components/States.jsx'
import { DecorativeBottomWaves, UniEventsLogo } from '../components/UniEventsBranding.jsx'

const schema = z.object({
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(8, 'Use at least 8 characters.'),
})

export default function SignInPage() {
  const { signIn, user, loading, hasSupabaseConfig, homeForRole } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  })

  if (loading) return <LoadingScreen label="Preparing sign in" />
  if (user) return <Navigate to={homeForRole} replace />

  const submit = async (values) => {
    try {
      const profile = await signIn(values.email, values.password)
      notify('Welcome back.')
      navigate(location.state?.from?.pathname || `/${profile.role.toLowerCase()}`, { replace: true })
    } catch (error) {
      notify(error.message, 'error')
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F5FA] dark:bg-[#0E101A] relative flex flex-col justify-between overflow-x-hidden transition-colors">
      <DecorativeBottomWaves />

      <header className="relative z-10 max-w-6xl w-full mx-auto px-6 py-5 flex items-center justify-between">
        <Link to="/" className="hover:opacity-90 transition-opacity"><UniEventsLogo /></Link>
        <Link to="/" className="text-[12.5px] font-semibold text-[#626779] dark:text-[#9EA4BD] hover:text-[#7546E8] inline-flex items-center gap-1.5">
          <ArrowLeft className="w-4 h-4" />
          <span>Back to UniEvents</span>
        </Link>
      </header>

      <main className="relative z-10 max-w-md w-full mx-auto px-6 py-8 my-auto">
        <div className="ue-card p-6 sm:p-8">
          <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#ECE7FC] dark:bg-[#7546E8]/20 text-[#6B42E0] dark:text-[#C4B5FD] text-[11px] font-semibold">
            Welcome back
          </span>
          <h2 className="text-[22px] font-bold text-[#151820] dark:text-[#F3F4FA] mt-3">Good to see you again.</h2>
          <p className="text-[13px] text-[#626779] dark:text-[#9EA4BD] mt-1">Sign in with your Supabase campus account.</p>

          {!hasSupabaseConfig && (
            <div className="mt-4 p-3 rounded-[10px] bg-[#FFF1D4] text-[#9A6008] text-[12px]">
              Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to <code>frontend/.env</code>.
            </div>
          )}

          <form onSubmit={handleSubmit(submit)} className="mt-5 space-y-4">
            <div>
              <label className="block text-[12px] font-semibold text-[#151820] dark:text-[#F3F4FA] mb-1.5">Campus email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#7E8296] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  placeholder="you@university.edu"
                  autoComplete="email"
                  className="w-full h-10 pl-10 pr-3.5 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] dark:border-[#282D45] text-[13px] text-[#151820] dark:text-[#F3F4FA] outline-none focus:border-[#7546E8]"
                  {...register('email')}
                />
              </div>
              {errors.email && <p className="text-[11.5px] text-[#C83558] mt-1">{errors.email.message}</p>}
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#151820] dark:text-[#F3F4FA] mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#7E8296] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  placeholder="Your password"
                  autoComplete="current-password"
                  className="w-full h-10 pl-10 pr-3.5 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] dark:border-[#282D45] text-[13px] text-[#151820] dark:text-[#F3F4FA] outline-none focus:border-[#7546E8]"
                  {...register('password')}
                />
              </div>
              {errors.password && <p className="text-[11.5px] text-[#C83558] mt-1">{errors.password.message}</p>}
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !hasSupabaseConfig}
              className="w-full h-10 rounded-full ue-btn-gradient text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <span>{isSubmitting ? 'Signing in…' : 'Sign in'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-[#F0F1F7] dark:border-[#262B42] text-center text-[12.5px] text-[#626779] dark:text-[#9EA4BD]">
            New to UniEvents? <Link to="/signup" className="font-semibold text-[#7546E8] dark:text-[#A78BFA] hover:underline">Create a student account</Link>
          </div>
          <p className="mt-2 text-center text-[11px] text-[#7E8296] dark:text-[#8E95B2]">
            Organizer and admin accounts are provisioned by campus administrators.
          </p>
        </div>
      </main>

      <footer className="relative z-10 max-w-6xl w-full mx-auto px-6 py-4 text-center text-[11.5px] text-[#7E8296] dark:text-[#8E95B2]">
        Secured by Supabase Auth &amp; Role-Based Access Control
      </footer>
    </div>
  )
}
