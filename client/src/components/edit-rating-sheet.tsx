import { useState } from 'react';

import { BottomSheet } from '@/components/bottom-sheet';
import { RatingForm } from '@/components/rating-form';
import type { Rating, RatingChanges } from '@/types';
import { canChangeVisitTime, ratingChanges } from '@/utils/rating-edit';

interface EditRatingSheetProps {
  rating: Rating;
  visible: boolean;
  onClose: () => void;
  /** Called with only the fields that changed; not called if nothing did. */
  onSave: (changes: RatingChanges) => void;
}

/**
 * The bottom sheet for editing one of your ratings: the rating form, filled in
 * with the rating's values. Saving sends only what changed, then closes.
 */
export function EditRatingSheet({ rating, visible, onClose, onSave }: EditRatingSheetProps) {
  // Fixed while the sheet is open, so the form and the save agree.
  const [timeEditable] = useState(() => canChangeVisitTime(rating, new Date()));

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Edit Rating">
      <RatingForm
        editing={rating}
        submitLabel="Save Changes"
        onSubmit={(input) => {
          const changes = ratingChanges(rating, input, timeEditable);
          if (Object.keys(changes).length > 0) onSave(changes);
          onClose();
        }}
      />
    </BottomSheet>
  );
}
