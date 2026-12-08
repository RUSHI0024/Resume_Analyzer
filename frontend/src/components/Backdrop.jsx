// Shared animated gradient backdrop used by every page.
export default function Backdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute -top-40 -left-32 h-[32rem] w-[32rem] animate-blob rounded-full bg-violet-600/25 blur-[120px]" />
      <div className="absolute top-1/3 -right-40 h-[30rem] w-[30rem] animate-blob rounded-full bg-cyan-500/15 blur-[120px] [animation-delay:-6s]" />
      <div className="absolute -bottom-32 left-1/4 h-[26rem] w-[26rem] animate-blob rounded-full bg-fuchsia-600/12 blur-[120px] [animation-delay:-12s]" />
      {/* subtle grid overlay */}
      <div
        className="absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black,transparent_75%)]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
        }}
      />
    </div>
  )
}
