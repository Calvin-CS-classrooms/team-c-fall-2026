import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, type ScrollViewProps } from 'react-native';

import { ScrollLockProvider } from '@/components/scroll-lock';

/**
 * A ScrollView for screens with text fields, so the field being typed in stays
 * visible above the on-screen keyboard (usability testing: testers couldn't see
 * what they were typing on the login screen).
 *
 * - iOS: the ScrollView adds the keyboard's height to its insets and scrolls the
 *   focused field into view itself.
 * - Android: the app draws edge to edge, so the window no longer shrinks for the
 *   keyboard; a KeyboardAvoidingView pads the bottom instead, and the native
 *   ScrollView keeps the focused field in view as it shrinks.
 *
 * Taps on buttons work while the keyboard is open, and dragging the content
 * dismisses the keyboard. Controls inside can pause scrolling with useScrollLock
 * (the crowd slider does while it is held).
 */
export function KeyboardAwareScroll({ children, scrollEnabled = true, ...props }: ScrollViewProps) {
  const [locked, setLocked] = useState(false);
  const scroll = (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
      scrollEnabled={scrollEnabled && !locked}
      {...props}>
      <ScrollLockProvider setLocked={setLocked}>{children}</ScrollLockProvider>
    </ScrollView>
  );

  if (Platform.OS !== 'android') return scroll;
  return (
    <KeyboardAvoidingView style={styles.flex} behavior="padding">
      {scroll}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
});
