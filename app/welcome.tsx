import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TaskFlowMark, WelcomeTickets } from '../components/Illustrations';
import { fonts, radius } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';

export default function WelcomeScreen() {
  const { colors } = useTheme();
  const router = useRouter();

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.content}>
          <View style={styles.brand}>
            <TaskFlowMark />
            <Text style={[styles.brandName, { color: colors.ink }]}>TaskFlow</Text>
          </View>
          <View style={styles.art} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            <View style={styles.tickets}>
              <WelcomeTickets />
            </View>
          </View>
          <View style={styles.intro}>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
              Plan it.{'\n'}<Text style={{ color: colors.orange }}>Finish it.</Text>
            </Text>
            <Text style={[styles.description, { color: colors.muted }]}>
              Turn daily priorities into trackable tickets. Set deadlines and see your progress.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.navigate('/(auth)/login')}
              style={({ pressed }) => [
                styles.button,
                { backgroundColor: colors.ink, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Text style={[styles.buttonLabel, { color: colors.inkInverse }]}>Get Started</Text>
              <Ionicons accessible={false} name="arrow-up-outline" size={19} color={colors.inkInverse} style={styles.arrow} />
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 20, paddingBottom: 28 },
  content: { flexGrow: 1, width: '100%', maxWidth: 420, alignSelf: 'center' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  brandName: { fontFamily: fonts.displayHeavy, fontSize: 20 },
  art: { flexGrow: 1, justifyContent: 'center', paddingVertical: 24 },
  tickets: { width: '100%', maxWidth: 330, aspectRatio: 300 / 220, alignSelf: 'center' },
  intro: { gap: 14 },
  title: { fontFamily: fonts.displayHeavy, fontSize: 48, letterSpacing: -0.5 },
  description: { fontFamily: fonts.body, fontSize: 15, lineHeight: 23, maxWidth: 300 },
  button: {
    marginTop: 9, width: '100%', minHeight: 56, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 8, paddingHorizontal: 20, borderRadius: radius.pill,
  },
  buttonLabel: { fontFamily: fonts.displayBold, fontSize: 16 },
  arrow: { transform: [{ rotate: '45deg' }] },
});
