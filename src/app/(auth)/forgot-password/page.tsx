import { ForgotPasswordForm } from './ForgotPasswordForm'

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const { error } = await searchParams
  return <ForgotPasswordForm linkExpired={error === 'link_expired'} />
}
