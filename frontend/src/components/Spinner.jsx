export default function Spinner({ text = 'Loading...' }) {
  return (
    <div className="text-center py-5">
      <div className="spinner-border text-success" role="status"></div>
      <p className="mt-3 mm-muted mb-0">{text}</p>
    </div>
  )
}
