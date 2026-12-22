import { RankFrame } from '../components/RankArt'
import type { ProfileDecoration } from './profileDecorationData'

export function ProfileAvatarDecoration({ decoration }: { decoration: ProfileDecoration | null | undefined }) {
  return <RankFrame rankKey={decoration?.key} />
}
