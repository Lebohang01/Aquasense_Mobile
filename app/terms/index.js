// app/app/terms/index.js
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { C } from '@/lib/theme';

const SECTIONS = [
  {
   title: '1. Purpose of AquaSense UJ',
       body: 'AquaSense UJ is a water-quality monitoring tool developed by students as an academic project for the University of Johannesburg (UJ). It provides water-quality information from IoT sensors and/or test data at campus water points, assessed against the applicable requirements of the SANS 241:2015 South African drinking water standard. The information is provided for educational and awareness purposes.',
     },
  {
    title: '2. Water Safety and Limitations',
        body: 'AquaSense UJ is an informational tool. It is not an official UJ Facilities Management system, a medical service, or an emergency service. Do not use the website or app as the sole basis for deciding whether water is safe to drink. Follow official University of Johannesburg and relevant authority communications, and seek certified laboratory testing where necessary. For genuine water-quality or health concerns, contact UJ Facilities Management or the relevant authorities directly.',
      },
  {
    itle: '3. Data Accuracy and Statuses',
        body: 'Readings may be delayed, incomplete, affected by sensor malfunction, or simulated rather than live during development and testing. Reasonable efforts are made to present useful information, but accuracy and uninterrupted availability are not guaranteed. SAFE, CAUTION and UNSAFE statuses reflect the available reading and the applicable assessment rules at the time of processing. A displayed status may not represent current conditions and is not a guarantee of drinking-water safety.',
      },
  {
    ttitle: '4. Accounts and Responsible Use',
         body: 'Account registration is intended for UJ students using a valid UJ student email, where registration is enabled. Users are responsible for protecting their login credentials and for activity carried out under their accounts. Users must provide truthful information when submitting water-quality reports or community verification votes. Misuse, unauthorised access, interference with monitoring systems, misleading submissions, harassment, spam or abuse may result in restricted access or account suspension.',
       },
  {
   title: '5. Data Collection and Privacy',
       body: 'AquaSense UJ may process information needed to operate its features, including email addresses, campus preferences, app usage data, check-ins, community verification votes, points, streaks and, where enabled, push-notification tokens. If the AI assistant is used, questions and relevant live sensor data may be sent to Groq, a third-party AI provider, to generate responses. Do not submit unnecessary sensitive personal information, particularly in AI chats or public content. Personal information should be handled in accordance with applicable privacy requirements and the project’s applicable privacy practices.',
     },
  {
     title: '6. Community Features',
        body: 'Community posts, comments and direct messages may be visible to other users according to the visibility and functionality provided in the app. Users should treat one another respectfully and must not use community features for harassment, spam, abuse or misleading information. Do not share sensitive personal information in public posts. Misuse may result in account suspension or restricted access.',
      },
  {
     title: '7. Availability and Changes to These Terms',
        body: 'Features, monitoring data, readings, maps, alerts and AI-generated explanations may change, be delayed or become temporarily unavailable. AquaSense UJ may update these terms as the academic project develops. Users should review the latest version when notified of changes. Continued use after updated terms take effect indicates acceptance where permitted by applicable law.',
      },
  {
   title: '8. Contact',
       body: 'Questions about these terms, the application or its monitoring information should be directed to the development team through the University of Johannesburg project channel under which AquaSense UJ was submitted.',
     },
];

export default function TermsScreen() {
  const router = useRouter();
  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()}><Text style={s.back}>← Back</Text></TouchableOpacity>
        <Text style={s.headerTitle}>Terms & Conditions</Text>
        <View style={{ width: 50 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
        <Text style={s.updated}>Last updated: 2026</Text>
        {SECTIONS.map(sec => (
          <View key={sec.title} style={{ marginBottom: 20 }}>
            <Text style={s.sectionTitle}>{sec.title}</Text>
            <Text style={s.sectionBody}>{sec.body}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:       { flex: 1, backgroundColor: C.bg0 },
  header:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14, backgroundColor: C.bg1, borderBottomWidth: 1, borderBottomColor: C.border },
  back:       { fontSize: 14, fontWeight: '600', color: C.blue, width: 50 },
  headerTitle:{ fontSize: 16, fontWeight: '700', color: C.text0 },
  updated:    { fontSize: 11, color: C.text2, marginBottom: 20 },
  sectionTitle:{ fontSize: 14, fontWeight: '700', color: C.text0, marginBottom: 6 },
  sectionBody:{ fontSize: 13, color: C.text1, lineHeight: 20 },
});
