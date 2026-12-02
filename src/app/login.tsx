import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '@/store/app';
import { colors } from '@/theme';
import { Field, Icon, PrimaryButton, SecondaryButton, s } from '@/components/ui';

export default function Login() {
  const { phase, busy, error, signIn } = useApp();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  if (phase === 'signedIn') return <Redirect href="/" />;

  return (
    <SafeAreaView style={s.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 24, gap: 24, flexGrow: 1, justifyContent: 'center' }}
          keyboardShouldPersistTaps="handled">
          <Icon name="fire" size={48} color={colors.heat} />
          <View style={{ gap: 6 }}>
            <Text style={[s.h1, { fontSize: 38 }]}>Thermo</Text>
            <Text style={s.muted}>Sign in with your eModul account, the same one as emodul.eu.</Text>
          </View>
          <View style={{ gap: 14 }}>
            <Field label="Username or email" value={username} onChangeText={setUsername}
              autoCapitalize="none" autoCorrect={false} textContentType="username" autoComplete="username" />
            <Field label="Password" value={password} onChangeText={setPassword}
              secureTextEntry textContentType="password" autoComplete="password"
              onSubmitEditing={() => void signIn(username, password)} />
            {error ? <Text style={s.error} accessibilityRole="alert">{error}</Text> : null}
          </View>
          <View style={{ gap: 12 }}>
            <PrimaryButton title="Sign in" busy={busy} disabled={!username || !password}
              onPress={() => void signIn(username, password)} />
            <SecondaryButton title="Try the demo account" color={colors.secondary}
              onPress={() => void signIn('test', 'test')} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
