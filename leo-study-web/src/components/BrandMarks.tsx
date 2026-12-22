import { getBrandChoice, getBrandIcon, type MarkId } from './brandData'

export function BrandMark({ mark = getBrandChoice(), size = 32, className }: {
  mark?: MarkId
  size?: number
  className?: string
}) {
  return <img className={className} src={getBrandIcon(mark)} width={size} height={size} alt="" aria-hidden="true" />
}
