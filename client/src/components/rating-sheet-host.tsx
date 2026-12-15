import { useRouter } from 'expo-router';

import { RatingDetailSheet } from '@/components/rating-detail-sheet';
import { confirmDeleteRating } from '@/components/rating-history-row';
import { useAppData } from '@/context/app-context';
import { getUserById } from '@/data/users';
import { useNow } from '@/hooks/use-now';
import { ratingAuthorLabel } from '@/utils/ratings';

interface RatingSheetHostProps {
  /** The rating to show; the pop-up is hidden while this is null. */
  ratingId: number | null;
  onClose: () => void;
  /** Show the "See all reviews for this space" link (off on that page itself). */
  showSeeAllReviews?: boolean;
}

/**
 * The rating pop-up wired to the app's data: who wrote it, where, like and
 * dislike, comments, and Delete on your own ratings. Any screen can show it by
 * keeping the open rating id.
 */
export function RatingSheetHost({ ratingId, onClose, showSeeAllReviews = true }: RatingSheetHostProps) {
  const router = useRouter();
  const now = useNow();
  const { ratings, spaces, locations, account, settings, voteOnRating, setCommentCount, deleteRating } = useAppData();

  const rating = ratings.find((item) => item.id === ratingId) ?? null;
  const space = rating ? spaces.find((item) => item.id === rating.spaceId) : undefined;
  const building = space ? locations.find((item) => item.id === space.locationId) : undefined;
  const placeName = space ? [space.name, building?.name].filter(Boolean).join(' · ') : '';

  return (
    <RatingDetailSheet
      rating={rating}
      placeName={placeName}
      author={rating ? ratingAuthorLabel(rating, { currentUserId: account?.id, findUser: getUserById }) : ''}
      minutesAgo={rating ? Math.max(0, Math.floor((now.getTime() - new Date(rating.createdAt).getTime()) / 60000)) : 0}
      onClose={onClose}
      onVote={rating && account ? (vote) => voteOnRating(rating.id, vote) : undefined}
      canComment={Boolean(account)}
      anonymousByDefault={settings.anonymousMode}
      onCommentCountChange={rating ? (count) => setCommentCount(rating.id, count) : undefined}
      onDelete={
        rating && account && rating.userId === account.id
          ? () =>
              confirmDeleteRating(rating, space?.name ?? 'this space', () => {
                onClose();
                deleteRating(rating.id);
              })
          : undefined
      }
      onSeeAllReviews={
        showSeeAllReviews && rating
          ? () => {
              onClose();
              router.push(`/space/${rating.spaceId}` as never);
            }
          : undefined
      }
    />
  );
}
