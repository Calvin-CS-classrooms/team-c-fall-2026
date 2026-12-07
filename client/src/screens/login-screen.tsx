import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { CalvinEmailInput } from '@/components/calvin-email-input';
import { KeyboardAwareScroll } from '@/components/keyboard-aware-scroll';
import { PressableScale } from '@/components/pressable-scale';
import { Colors } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import { useAppData } from '@/context/app-context';
import { toCalvinEmail } from '@/utils/calvin-email';


/**
 * Login screen: the sign-in view shown to signed-out users. Contains input
 * fields for the Calvin email and password, a show/hide password toggle, and
 * a sign-in button. Only @calvin.edu accounts are accepted, and the server
 * checks the password. A link under the button opens the Create account
 * screen; an account that never entered its sign-up code gets a link to do so.
 */
export function LoginScreen() {
  const router = useRouter();
  const { logIn } = useAppData();
  // The part of the Calvin email before the @.
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  // Whether the password is currently visible (toggled by the eye icon).
  const [showPassword, setShowPassword] = useState(false);
  // Validation/login error message to display, if any.
  const [error, setError] = useState('');
  // Set when the account exists but its email wasn't confirmed with the code.
  const [needsCode, setNeedsCode] = useState(false);
  const [busy, setBusy] = useState(false);

  // Attempts to log in and surfaces any error returned by the auth logic.
  const handleLogIn = async () => {
    if (busy) return;
    setError('');
    setNeedsCode(false);
    setBusy(true);
    const result = await logIn(toCalvinEmail(username), password);
    // On success the app switches to the tabs and this screen goes away.
    if (result) {
      setError(result.message);
      setNeedsCode(Boolean(result.needsCode));
      setBusy(false);
    }
  };

  const enterCode = () => router.push({ pathname: '/signup', params: { email: toCalvinEmail(username) } });

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAwareScroll contentContainerStyle={styles.scrollContent}>
          <View style={styles.brand}>
            <Image
              source={require('@/assets/images/calvin_logo.webp')}
              style={styles.logo}
              contentFit="contain"
              accessibilityLabel="Calvin University shield logo"
            />
            <Text style={styles.title}>Calvin Ratings</Text>
            <Text style={styles.subtitle}>Find the right spot on campus, right now</Text>
          </View>

          <View style={styles.form}>
            <View style={styles.field}>
              <Text style={styles.label}>Calvin email</Text>
              {/* Students type only their username; @calvin.edu is shown after it. */}
              <CalvinEmailInput
                value={username}
                onChangeText={setUsername}
                returnKeyType="next"
                containerStyle={styles.inputRow}
                inputStyle={styles.input}
                leading={<Ionicons name="mail-outline" size={18} color={Colors.textMuted} />}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Password</Text>
              <View style={styles.inputRow}>
                <Ionicons name="lock-closed-outline" size={18} color={Colors.textMuted} />
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Password"
                  placeholderTextColor={Colors.textMuted}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  textContentType="password"
                  autoComplete="password"
                  returnKeyType="go"
                  onSubmitEditing={handleLogIn}
                  style={styles.input}
                />
                <PressableScale
                  onPress={() => setShowPassword((value) => !value)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}>
                  <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={18} color={Colors.textMuted} />
                </PressableScale>
              </View>
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            {needsCode ? (
              <PressableScale onPress={enterCode} accessibilityRole="link" style={styles.signUpRow}>
                <Text style={styles.signUpLink}>Enter your code</Text>
              </PressableScale>
            ) : null}

            {busy ? (
              <ActivityIndicator color={Colors.maroon} accessibilityLabel="Logging in" />
            ) : (
              <ActionButton label="Log In" icon="log-in-outline" onPress={handleLogIn} />
            )}
            <PressableScale
              onPress={() => router.push('/signup')}
              accessibilityRole="link"
              accessibilityLabel="New here? Create an account"
              style={styles.signUpRow}>
              <Text style={styles.signUpText}>
                New here? <Text style={styles.signUpLink}>Create an account</Text>
              </Text>
            </PressableScale>
            <Text style={styles.footnote}>Only @calvin.edu accounts can access Calvin Ratings.</Text>
          </View>
      </KeyboardAwareScroll>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 32,
    gap: 32,
  },
  brand: {
    alignItems: 'center',
    gap: 8,
  },
  logo: {
    width: 160,
    height: 160,
    marginBottom: 8,
  },
  title: {
    fontFamily: Typography.extraBold,
    fontSize: 32,
    color: Colors.maroon,
  },
  subtitle: {
    fontFamily: Typography.medium,
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  form: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    gap: 16,
  },
  field: {
    gap: 6,
  },
  label: {
    fontFamily: Typography.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  input: {
    flex: 1,
    fontFamily: Typography.medium,
    fontSize: 15,
    color: Colors.textPrimary,
    padding: 0,
  },
  errorText: {
    fontFamily: Typography.semiBold,
    fontSize: 12,
    color: Colors.danger,
  },
  signUpRow: {
    alignSelf: 'center',
    paddingVertical: 4,
  },
  signUpText: {
    fontFamily: Typography.medium,
    fontSize: 14,
    color: Colors.textSecondary,
  },
  signUpLink: {
    fontFamily: Typography.bold,
    color: Colors.maroon,
  },
  footnote: {
    fontFamily: Typography.medium,
    fontSize: 12,
    color: Colors.textMuted,
    textAlign: 'center',
  },
});
