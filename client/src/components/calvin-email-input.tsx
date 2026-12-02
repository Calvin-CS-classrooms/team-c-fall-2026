import type { ReactNode } from 'react';
import { StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';

import { Colors } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import { CALVIN_DOMAIN, usernameFromInput } from '@/utils/calvin-email';

interface CalvinEmailInputProps
  extends Omit<TextInputProps, 'value' | 'onChangeText' | 'style' | 'keyboardType' | 'autoComplete' | 'textContentType'> {
  /** The part before the @, e.g. "jd123". */
  value: string;
  onChangeText: (username: string) => void;
  /** Style of the box around the input and the @calvin.edu. */
  containerStyle?: StyleProp<ViewStyle>;
  /** Style of the typed text. */
  inputStyle?: StyleProp<TextStyle>;
  /** Optional element before the input, e.g. a mail icon. */
  leading?: ReactNode;
}

/**
 * An email field where the student types only their Calvin username:
 * "@calvin.edu" is always shown after it. Pasting a whole Calvin address
 * still works; the duplicate @calvin.edu is dropped. Convert the value to a
 * full address with toCalvinEmail before using it.
 */
export function CalvinEmailInput({
  value,
  onChangeText,
  containerStyle,
  inputStyle,
  leading,
  accessibilityLabel = 'Calvin email',
  ...inputProps
}: CalvinEmailInputProps) {
  return (
    <View style={[styles.row, containerStyle]}>
      {leading}
      <TextInput
        value={value}
        onChangeText={(text) => onChangeText(usernameFromInput(text))}
        placeholder="username"
        placeholderTextColor={Colors.textMuted}
        autoCapitalize="none"
        autoCorrect={false}
        // Not "email-address": that keyboard pushes the @, which isn't needed here.
        keyboardType="default"
        autoComplete="username"
        textContentType="username"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={`Type the part before ${CALVIN_DOMAIN}`}
        style={[styles.input, inputStyle]}
        {...inputProps}
      />
      <Text style={styles.domain} accessibilityElementsHidden importantForAccessibility="no">
        {CALVIN_DOMAIN}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    minWidth: 0,
    padding: 0,
    fontFamily: Typography.medium,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  domain: {
    marginLeft: 4,
    fontFamily: Typography.semiBold,
    fontSize: 15,
    color: Colors.textSecondary,
  },
});
