import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { PressableScale } from '@/components/pressable-scale';
import { Colors } from '@/constants/colors';
import { Typography } from '@/constants/typography';

interface TutorialStep {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
}

/**
 * The walkthrough steps. They cover the things students struggled to find in
 * usability testing: the live feed, the + button, and suggesting a space.
 */
export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    icon: 'sparkles-outline',
    title: 'Ask for a spot',
    body: 'Type what you need in the search bar on Home, like "quiet study spot near the library", and get a suggestion.',
  },
  {
    icon: 'pulse-outline',
    title: 'See what is happening now',
    body: 'The Live Activity Feed on Home shows the latest ratings from other students: how busy and how loud each space is right now.',
  },
  {
    icon: 'add-circle-outline',
    title: 'Rate or suggest with +',
    body: 'Tap + at the bottom to rate a space you are in, or to suggest a new space that is missing from the app.',
  },
  {
    icon: 'compass-outline',
    title: 'Explore buildings',
    body: 'Explore and Map list every building. Open one to see its floors and spaces, and tap Rate this space on any of them.',
  },
  {
    icon: 'bookmark-outline',
    title: 'Save your favorites',
    body: 'Tap the bookmark on a space to save it. Your saved spots and settings, like Anonymous Mode, are on Profile.',
  },
];

interface TutorialSheetProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * A short walkthrough of the app, opened from the ? button on Home. One card
 * per step, with Back and Next buttons and a dot for each step.
 *
 * @param visible - Whether the walkthrough is shown.
 * @param onClose - Called when the student closes or finishes it.
 */
export function TutorialSheet({ visible, onClose }: TutorialSheetProps) {
  const [index, setIndex] = useState(0);
  const step = TUTORIAL_STEPS[index];
  const isLast = index === TUTORIAL_STEPS.length - 1;

  // Start from the first step next time it opens.
  const close = () => {
    setIndex(0);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={close}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close the tutorial" />
        <View style={styles.card} accessibilityViewIsModal>
          <View style={styles.headerRow}>
            <Text style={styles.counter}>{`${index + 1} of ${TUTORIAL_STEPS.length}`}</Text>
            <PressableScale onPress={close} hitSlop={8} accessibilityRole="button" accessibilityLabel="Close the tutorial">
              <Ionicons name="close" size={22} color={Colors.textSecondary} />
            </PressableScale>
          </View>

          <View style={styles.iconCircle}>
            <Ionicons name={step.icon} size={30} color={Colors.maroon} />
          </View>
          <Text style={styles.title} accessibilityRole="header">
            {step.title}
          </Text>
          <Text style={styles.body}>{step.body}</Text>

          <View style={styles.dots}>
            {TUTORIAL_STEPS.map((item, dotIndex) => (
              <View key={item.title} style={[styles.dot, dotIndex === index && styles.dotActive]} />
            ))}
          </View>

          <View style={styles.buttons}>
            {index > 0 ? (
              <PressableScale
                onPress={() => setIndex(index - 1)}
                style={styles.backButton}
                accessibilityRole="button"
                accessibilityLabel="Previous tip">
                <Text style={styles.backText}>Back</Text>
              </PressableScale>
            ) : null}
            <View style={styles.nextButton}>
              <ActionButton
                label={isLast ? 'Got it' : 'Next'}
                icon={isLast ? 'checkmark' : 'arrow-forward'}
                onPress={isLast ? close : () => setIndex(index + 1)}
              />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: 'rgba(36, 26, 26, 0.45)',
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: Colors.surface,
    borderRadius: 24,
    padding: 20,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  counter: {
    fontFamily: Typography.semiBold,
    fontSize: 12,
    color: Colors.textMuted,
  },
  iconCircle: {
    alignSelf: 'center',
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceAlt,
  },
  title: {
    fontFamily: Typography.extraBold,
    fontSize: 19,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  body: {
    fontFamily: Typography.medium,
    fontSize: 14,
    lineHeight: 20,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: 4,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.border,
  },
  dotActive: {
    width: 18,
    backgroundColor: Colors.maroon,
  },
  buttons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
  },
  backButton: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backText: {
    fontFamily: Typography.semiBold,
    fontSize: 14,
    color: Colors.maroon,
  },
  nextButton: {
    flex: 1,
  },
});
