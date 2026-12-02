import { ScrollView, Text } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import { useApp } from '@/store/app';
import { colors } from '@/theme';
import { Card, Row, SecondaryButton, s } from '@/components/ui';

export default function Settings() {
  const { selected, modules, units, signOut } = useApp();

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
        <Text style={s.h1}>Settings</Text>

        <Card style={{ paddingVertical: 0 }}>
          <Row title="Controllers" value={`${selected?.name ?? ''} · ${modules.length}`} icon="home-outline"
            onPress={() => router.push('/controllers')} />
          <Row title="Rooms" value="Rename, icons, order" icon="sofa-outline" onPress={() => router.push('/rooms')} />
          <Row title="System devices" value={units.length ? `${units.length} units` : undefined} icon="access-point"
            onPress={() => router.push('/devices')} />
          <Row title="Alerts" icon="bell-outline" onPress={() => router.push('/alerts')} last />
        </Card>

        <Card style={{ paddingVertical: 0 }}>
          <Row title="Version" value={Constants.expoConfig?.version ?? ''} icon="information-outline" last />
        </Card>

        <SecondaryButton title="Sign out" color={colors.danger} onPress={() => void signOut()} />
      </ScrollView>
    </SafeAreaView>
  );
}
