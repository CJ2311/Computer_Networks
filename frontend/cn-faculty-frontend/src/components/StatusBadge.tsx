type Props = { status: string }
export default function StatusBadge({ status }: Props) {
  const key = status.toLowerCase().replaceAll(' ', '-')
  return <span className={`badge badge-${key}`}>{status}</span>
}
