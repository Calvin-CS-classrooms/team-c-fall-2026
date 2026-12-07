import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { CalvinEmailInput } from '@/components/calvin-email-input';
import { KeyboardAwareScroll } from '@/components/keyboard-aware-scroll';
import { PressableScale } from '@/components/pressable-scale';
import { Colors } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import { useAppData } from '@/context/app-context';
import { ApiError } from '@/services/api-client';
import { createAccount, resendCode, verifyAccount } from '@/services/auth-api';
import { toCalvinEmail } from '@/utils/calvin-email';
import { MIN_PASSWORD_LENGTH, validateSignUp, type SignUpErrors, type SignUpForm } from '@/utils/signup-validation';

const EMPTY_FORM: SignUpForm = { firstName: '', lastName: '', email: '', password: '', confirmPassword: '' };

/** The message of an error from the server, or a generic one. */
function messageOf(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

/**
 * Create account screen, reached from "New here? Create an account" on Log In.
 *
 * Checks the form, then asks the server to create the account. Supabase
 * emails a code to the Calvin email; the screen then asks for it, and a
 * correct code confirms the account and logs the student in.
 *
 * Log In opens this screen with an `email` param to go straight to the code
 * step, for an account whose code wasn't entered yet.
 */
export function SignUpScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const [form, setForm] = useState<SignUpForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<SignUpErrors>({});
  // A problem that isn't about one field, e.g. the server being unreachable.
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  // Set once the code is emailed: the address it was sent to.
  const [codeSentTo, setCodeSentTo] = useState<string | null>(
    typeof params.email === 'string' && params.email ? params.email : null,
  );

  const setField = (field: keyof SignUpForm) => (value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    // Clear a field's error as soon as the student starts fixing it.
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const goToLogIn = () => router.replace('/login');

  const handleSubmit = async () => {
    setFormError('');
    // The email field holds only the username; add @calvin.edu before checking.
    const email = toCalvinEmail(form.email);
    const found = validateSignUp({ ...form, email });
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      const result = await createAccount({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email,
        password: form.password,
      });
      setCodeSentTo(result.email);
    } catch (error) {
      const message = messageOf(error);
      const field = error instanceof ApiError ? (error.field as keyof SignUpForm | undefined) : undefined;
      if (field && field in EMPTY_FORM) setErrors({ [field]: message });
      else setFormError(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (codeSentTo) {
    return <VerifyCodeStep email={codeSentTo} onChangeEmail={() => setCodeSentTo(null)} onLogIn={goToLogIn} />;
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAwareScroll contentContainerStyle={styles.scrollContent}>
          <View style={styles.header}>
            <Text style={styles.title}>Create your account</Text>
            <Text style={styles.subtitle}>Use your Calvin email. We&apos;ll send you a code to confirm it.</Text>
          </View>

          <View style={styles.form}>
            <View style={styles.nameRow}>
              <Field
                label="First name"
                testID="signup-first-name"
                value={form.firstName}
                onChangeText={setField('firstName')}
                error={errors.firstName}
                autoComplete="given-name"
                textContentType="givenName"
              />
              <Field
                label="Last name (optional)"
                testID="signup-last-name"
                value={form.lastName}
                onChangeText={setField('lastName')}
                error={errors.lastName}
                autoComplete="family-name"
                textContentType="familyName"
              />
            </View>
            {/* Students type only their username; @calvin.edu is shown after it. */}
            <View style={styles.field}>
              <Text style={styles.label}>Calvin email</Text>
              <CalvinEmailInput
                testID="signup-email"
                value={form.email}
                onChangeText={setField('email')}
                containerStyle={[styles.input, errors.email ? styles.inputError : null]}
              />
              {errors.email ? <Text style={styles.fieldError}>{errors.email}</Text> : null}
            </View>
            <Field
              label="Password"
              testID="signup-password"
              value={form.password}
              onChangeText={setField('password')}
              error={errors.password}
              placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="new-password"
              textContentType="newPassword"
            />
            <Field
              label="Confirm password"
              testID="signup-confirm-password"
              value={form.confirmPassword}
              onChangeText={setField('confirmPassword')}
              error={errors.confirmPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="go"
              onSubmitEditing={handleSubmit}
            />
            <PressableScale
              onPress={() => setShowPassword((value) => !value)}
              accessibilityRole="button"
              style={styles.showPassword}>
              <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={16} color={Colors.textSecondary} />
              <Text style={styles.showPasswordText}>{showPassword ? 'Hide passwords' : 'Show passwords'}</Text>
            </PressableScale>

            {formError ? <Text style={styles.formError}>{formError}</Text> : null}

            {submitting ? (
              <ActivityIndicator color={Colors.maroon} accessibilityLabel="Creating your account" />
            ) : (
              <ActionButton label="Create Account" icon="person-add-outline" onPress={handleSubmit} />
            )}

            <PressableScale onPress={goToLogIn} accessibilityRole="link" style={styles.linkRow}>
              <Text style={styles.linkText}>Already have an account? Log in</Text>
            </PressableScale>
          </View>
      </KeyboardAwareScroll>
    </SafeAreaView>
  );
}

// How many digits Supabase's sign-up code has (6 by default, up to 8).
const MIN_CODE_LENGTH = 6;
const MAX_CODE_LENGTH = 8;

interface VerifyCodeStepProps {
  email: string;
  onChangeEmail: () => void;
  onLogIn: () => void;
}

/**
 * The second sign-up step: enter the code emailed to `email`. A correct code
 * confirms the account and logs the student in (the app then shows the tabs).
 */
function VerifyCodeStep({ email, onChangeEmail, onLogIn }: VerifyCodeStepProps) {
  const { startSession } = useAppData();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const handleVerify = async () => {
    setError('');
    setNotice('');
    if (code.length < MIN_CODE_LENGTH) {
      setError(`Enter the ${MIN_CODE_LENGTH}-digit code from the email.`);
      return;
    }
    setBusy(true);
    try {
      startSession(await verifyAccount(email, code));
    } catch (caught) {
      setError(messageOf(caught));
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const result = await resendCode(email);
      setNotice(result.message);
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAwareScroll contentContainerStyle={styles.scrollContent}>
        <View style={styles.sentCard}>
          <View style={styles.sentIcon}>
            <Ionicons name="mail-unread-outline" size={32} color={Colors.maroon} />
          </View>
          <Text style={styles.title}>Check your email</Text>
          <Text style={styles.body}>We sent a code to</Text>
          <Text style={styles.email}>{email}</Text>
          <Text style={styles.body}>Enter it below to finish creating your account. Check your spam folder too.</Text>

          <TextInput
            testID="signup-code"
            value={code}
            onChangeText={(value) => {
              setCode(value.replace(/\D/g, '').slice(0, MAX_CODE_LENGTH));
              setError('');
            }}
            placeholder="123456"
            placeholderTextColor={Colors.textMuted}
            accessibilityLabel="Code from the email"
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={MAX_CODE_LENGTH}
            returnKeyType="go"
            onSubmitEditing={handleVerify}
            style={[styles.input, styles.codeInput, error ? styles.inputError : null]}
          />
          {error ? <Text style={styles.formError}>{error}</Text> : null}
          {notice ? <Text style={styles.body}>{notice}</Text> : null}

          {busy ? (
            <ActivityIndicator color={Colors.maroon} accessibilityLabel="Checking" />
          ) : (
            <View style={styles.codeActions}>
              <ActionButton label="Confirm" icon="checkmark-circle-outline" onPress={handleVerify} />
              <PressableScale onPress={handleResend} accessibilityRole="button" style={styles.linkRow}>
                <Text style={styles.linkText}>Send a new code</Text>
              </PressableScale>
              <PressableScale onPress={onChangeEmail} accessibilityRole="button" style={styles.linkRow}>
                <Text style={styles.secondaryLinkText}>Use a different email</Text>
              </PressableScale>
              <PressableScale onPress={onLogIn} accessibilityRole="link" style={styles.linkRow}>
                <Text style={styles.secondaryLinkText}>Back to Log In</Text>
              </PressableScale>
            </View>
          )}
        </View>
      </KeyboardAwareScroll>
    </SafeAreaView>
  );
}

interface FieldProps extends TextInputProps {
  label: string;
  error?: string;
}

// A labelled text input with its error message underneath.
function Field({ label, error, style, ...inputProps }: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={Colors.textMuted}
        accessibilityLabel={label}
        style={[styles.input, error ? styles.inputError : null, style]}
        {...inputProps}
      />
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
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
    gap: 24,
  },
  header: {
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontFamily: Typography.extraBold,
    fontSize: 26,
    color: Colors.maroon,
    textAlign: 'center',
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
    gap: 14,
  },
  nameRow: {
    flexDirection: 'row',
    gap: 12,
  },
  field: {
    flex: 1,
    gap: 6,
  },
  label: {
    fontFamily: Typography.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  input: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: Typography.medium,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  inputError: {
    borderColor: Colors.danger,
  },
  fieldError: {
    fontFamily: Typography.semiBold,
    fontSize: 12,
    color: Colors.danger,
  },
  showPassword: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
  },
  showPasswordText: {
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  formError: {
    fontFamily: Typography.semiBold,
    fontSize: 13,
    color: Colors.danger,
    textAlign: 'center',
  },
  linkRow: {
    alignSelf: 'center',
    paddingVertical: 4,
  },
  linkText: {
    fontFamily: Typography.semiBold,
    fontSize: 14,
    color: Colors.maroon,
  },
  secondaryLinkText: {
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  codeInput: {
    alignSelf: 'stretch',
    textAlign: 'center',
    fontFamily: Typography.bold,
    fontSize: 24,
    letterSpacing: 6,
    marginTop: 6,
  },
  codeActions: {
    alignSelf: 'stretch',
    gap: 6,
    marginTop: 4,
  },
  sentCard: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 24,
  },
  sentIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  body: {
    fontFamily: Typography.medium,
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  email: {
    fontFamily: Typography.bold,
    fontSize: 15,
    color: Colors.textPrimary,
    marginBottom: 6,
  },
});
