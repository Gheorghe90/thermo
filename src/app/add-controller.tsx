import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '@/store/app';
import { colors } from '@/theme';
import { Field, Icon, PrimaryButton, s } from '@/components/ui';

export default function AddController() {
  const registerController = useApp((st) => st.registerController);
  const [step, setStep] = useState(1);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const c = Number(code.trim());
    if (!Number.isInteger(c) || c <= 0) return setError('The code should be numbers only.');
    setBusy(true);
    const err = await registerController(name.trim() || 'My controller', c, email, notes);
    setBusy(false);
    setError(err);
    if (!err) setStep(3);
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.screen}>
      <ScrollView contentContainerStyle={{ padding: 24, gap: 18, flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', gap: 6, alignSelf: 'center' }} accessibilityLabel={`Step ${step} of 3`}>
          {[1, 2, 3].map((i) => (
            <View key={i} style={{ height: 6, borderRadius: 3, width: i === step ? 24 : 6, backgroundColor: i <= step ? colors.heat : '#3A3E46' }} />
          ))}
        </View>

        {step === 1 ? (
          <>
            <Text style={s.h2}>Get a code from your controller</Text>
            {[
              "On the controller open Fitter's menu › Internet module and turn it on.",
              'Choose Registration. A code appears after a few seconds.',
              'The code expires quickly, so enter it right away.',
            ].map((t, i) => (
              <View key={t} style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.cardHeat, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: colors.heat, fontWeight: '700' }}>{i + 1}</Text>
                </View>
                <Text style={[s.body, { flex: 1, lineHeight: 22 }]}>{t}</Text>
              </View>
            ))}
            <View style={{ flex: 1 }} />
            <PrimaryButton title="I have the code" onPress={() => setStep(2)} />
          </>
        ) : null}

        {step === 2 ? (
          <>
            <Text style={s.h2}>Enter the code</Text>
            <Field label="Registration code" value={code} onChangeText={setCode} keyboardType="number-pad"
              style={{ height: 64, fontSize: 28, fontWeight: '600', letterSpacing: 6 }} autoFocus />
            <Field label="Name it" placeholder="e.g. Country house" value={name} onChangeText={setName} />
            <Field label="Alert email (optional)" value={email} onChangeText={setEmail}
              keyboardType="email-address" autoCapitalize="none" />
            <Field label="Installer notes (optional)" placeholder="Name, phone…" value={notes} onChangeText={setNotes} />
            {error ? <Text style={s.error} accessibilityRole="alert">{error}</Text> : null}
            <View style={{ flex: 1 }} />
            <PrimaryButton title="Add controller" busy={busy} disabled={!code} onPress={() => void submit()} />
          </>
        ) : null}

        {step === 3 ? (
          <View style={{ flex: 1, alignItems: 'center', gap: 16, paddingTop: 60 }}>
            <Icon name="check-circle" size={96} color={colors.ok} />
            <Text style={[s.h2, { textAlign: 'center' }]}>{name.trim() || 'Controller'} added</Text>
            <Text style={[s.muted, { textAlign: 'center' }]}>
              It can take a minute for its rooms to appear while the controller syncs.
            </Text>
            <View style={{ flex: 1 }} />
            <PrimaryButton title="Done" onPress={() => router.back()} style={{ alignSelf: 'stretch' }} />
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
