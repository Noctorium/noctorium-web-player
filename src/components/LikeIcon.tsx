import { Heart, Star, ThumbsUp } from '../icons';
import { useMore } from '../looks';

/** What likes a song, in the icon the listener chose: filled in once it is liked. */
export function LikeIcon({ size, liked }: { size: number; liked: boolean }) {
  const { likeIcon } = useMore();
  const Icon = likeIcon === 'STAR' ? Star : likeIcon === 'THUMB' ? ThumbsUp : Heart;
  return <Icon size={size} fill={liked ? 'currentColor' : 'none'} />;
}
