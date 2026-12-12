import clsx from 'clsx'

export function BigoBioLogo({ className }: { className?: string }) {
  return (
    <img
      className={clsx('bigobio-logo', className)}
      src="/brand/bigobio-wordmark.svg"
      width={1478}
      height={460}
      alt="BigoBio"
    />
  )
}
