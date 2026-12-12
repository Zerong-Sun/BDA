interface WorkflowPathProps {
  totalSteps: number
  activeStep: number
}

export function WorkflowPath({ totalSteps, activeStep }: WorkflowPathProps) {
  const progressPercent = (activeStep / totalSteps) * 100

  return (
    <div className="guide-path-horizontal h-1 w-full bg-accent-bg" aria-hidden="true">
      <div className="h-full bg-accent" style={{ width: `${progressPercent}%` }} />
    </div>
  )
}
