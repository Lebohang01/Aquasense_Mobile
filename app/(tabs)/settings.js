// app/(tabs)/settings.js — Full Settings Screen
import { useRouter } from 'expo-router';
import { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  ScrollView, Switch, Alert, ActivityIndicator, Modal, Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabase';
import { isBiometricAvailable, getBiometricPreference, setBiometricPreference } from '@/lib/biometricAuth';
import { C } from '@/lib/theme';
import { CAMPUSES, getCampusPreference, cacheCampus } from '@/lib/campus';


const DEFAULT_THRESHOLDS = {
  ph_min:5.0, ph_max:9.7, tds_max:1200, turbidity_max:5, temp_min:5, temp_max:25,
};

function SectionLabel({ title }) {
  return <Text style={s.sectionLabel}>{title}</Text>;
}

function Row({ icon, label, subtitle, right, onPress, danger }) {
  const Wrap = onPress ? TouchableOpacity : View;
  return (
    <Wrap style={s.row} onPress={onPress} activeOpacity={0.7}>
      <View style={[s.iconBox, danger && { backgroundColor:'rgba(220,38,38,0.1)' }]}>
        <Text style={{ fontSize:18 }}>{icon}</Text>
      </View>
      <View style={{ flex:1 }}>
        <Text style={[s.rowLabel, danger && { color:C.red }]}>{label}</Text>
        {subtitle ? <Text style={s.rowSub}>{subtitle}</Text> : null}
      </View>
      {right ?? null}
    </Wrap>
  );
}

function ThresholdModal({ visible, thresholds, onClose, onSave }) {
  const [vals, setVals] = useState(thresholds);
  useEffect(() => setVals(thresholds), [thresholds]);

  const fields = [
    { key:'ph_min',        label:'pH Minimum',        unit:'',     step:0.1 },
    { key:'ph_max',        label:'pH Maximum',        unit:'',     step:0.1 },
    { key:'tds_max',       label:'TDS Maximum',       unit:'mg/L', step:50  },
    { key:'turbidity_max', label:'Turbidity Maximum', unit:'NTU',  step:0.5 },
    { key:'temp_min',      label:'Temperature Min',   unit:'°C',   step:1   },
    { key:'temp_max',      label:'Temperature Max',   unit:'°C',   step:1   },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={tm.overlay}>
        <View style={tm.sheet}>
          <Text style={tm.title}>⚗️ SANS 241:2015 Thresholds</Text>
          <Text style={tm.sub}>Customise alert trigger values</Text>
          <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight:340 }}>
            {fields.map(f => (
              <View key={f.key} style={tm.fieldRow}>
                <Text style={tm.fieldLabel}>{f.label}</Text>
                <View style={tm.controls}>
                  <TouchableOpacity style={tm.btn} onPress={() => setVals(v => ({ ...v, [f.key]: parseFloat(Math.max(0, v[f.key] - f.step).toFixed(1)) }))}>
                    <Text style={tm.btnTxt}>−</Text>
                  </TouchableOpacity>
                  <Text style={tm.val}>{vals[f.key]}{f.unit}</Text>
                  <TouchableOpacity style={tm.btn} onPress={() => setVals(v => ({ ...v, [f.key]: parseFloat((v[f.key] + f.step).toFixed(1)) }))}>
                    <Text style={tm.btnTxt}>＋</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </ScrollView>
          <View style={tm.btnRow}>
            <TouchableOpacity style={tm.cancelBtn} onPress={onClose}>
              <Text style={tm.cancelTxt}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={tm.saveBtn} onPress={() => onSave(vals)}>
              <Text style={tm.saveTxt}>Save Changes</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export default function SettingsScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [profile,      setProfile]      = useState(null);
  const [isAdmin,      setIsAdmin]      = useState(false);
  const [loading,      setLoading]      = useState(true);
  const [campus,       setCampus]       = useState('UJ APK');
  const [saving,       setSaving]       = useState(false);
  const [exporting,    setExporting]    = useState(false);
  const [pushNotifs,   setPushNotifs]   = useState(true);
  const [emailDigest,  setEmailDigest]  = useState(false);
  const [criticalOnly, setCriticalOnly] = useState(false);
  const [thresholds,   setThresholds]   = useState(DEFAULT_THRESHOLDS);
  const [showThresh,   setShowThresh]   = useState(false);
  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioEnabled,   setBioEnabled]   = useState(false);

  useEffect(() => {
    if (!user) return;
    (async () => {
      // also applies a campus picked on the sign-up form
      const pref = await getCampusPreference(user.id);
      const { data } = await supabase.from('users').select('*').eq('id', user.id).single();
      if (data) {
        setProfile(data);
        setIsAdmin(data.role === 'admin');
        setCampus(pref || 'UJ APK');
      }
      setLoading(false);
    })();
  }, [user]);

  useEffect(() => {
    isBiometricAvailable().then(setBioAvailable);
    getBiometricPreference().then(setBioEnabled);
  }, []);

  const saveCampus = async (c) => {
    setCampus(c);
    cacheCampus(c);
    setSaving(true);
    await supabase.from('users').update({ campus_preference: c }).eq('id', user.id);
    setSaving(false);
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text:'Cancel', style:'cancel' },
      { text:'Sign Out', style:'destructive', onPress: signOut },
    ]);
  };

  const handleExportData = async () => {
    setExporting(true);
    try {
      const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from('readings')
        .select('created_at, ph, tds, turbidity, temperature, sans_status, nodes(location_name, campus)')
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(1000);

      if (error) throw error;
      if (!data || data.length === 0) {
        Alert.alert('No data to export', 'No readings found in the last 30 days.');
        return;
      }

      const header = 'Date,Campus,Location,pH,TDS (mg/L),Turbidity (NTU),Temperature (C),Status';
      const rows = data.map(r => [
        new Date(r.created_at).toISOString(),
        r.nodes?.campus || '',
        r.nodes?.location_name || '',
        r.ph ?? '',
        r.tds ?? '',
        r.turbidity ?? '',
        r.temperature ?? '',
        r.sans_status || '',
      ].join(','));
      const csv = [header, ...rows].join('\n');

      await Share.share({
        title: 'AquaSense UJ — Readings Export',
        message: csv,
      });
    } catch (err) {
      Alert.alert('Export failed', err.message);
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={s.safe} edges={['top']}>
        <ActivityIndicator color={C.blue} style={{ marginTop:60 }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      {/* Profile header — navy brand band, matching the dashboard hero.
          Settings deliberately does NOT use the collapsible AppHeader —
          this is a static profile identity bar, not a scroll-away nav bar. */}
      <View style={s.profileHead}>
        <View style={s.avatar}>
          <Text style={s.avatarTxt}>
            {(profile?.email || user?.email || '?')[0].toUpperCase()}
          </Text>
        </View>
        <View style={{ flex:1 }}>
          <Text style={s.profileName}>{profile?.email?.split('@')[0] || 'User'}</Text>
          <Text style={s.profileEmail}>{profile?.email || user?.email}</Text>
          <View style={[s.badge, { backgroundColor: isAdmin ? 'rgba(124,58,237,0.25)' : 'rgba(15,160,223,0.2)' }]}>
            <Text style={[s.badgeTxt, { color: isAdmin ? '#c4b5fd' : C.blueLight }]}>
              {isAdmin ? '⚙️ Admin' : '🎓 Student'} · {campus}
            </Text>
          </View>
        </View>
        {saving && <ActivityIndicator size="small" color={C.blueLight} />}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom:50 }}>

        {/* Campus */}
        <SectionLabel title="MY CAMPUS" />
        <View style={s.section}>
          <View style={s.campusGrid}>
            {CAMPUSES.map(c => (
              <TouchableOpacity key={c} style={[s.campusChip, campus===c && s.campusChipOn]} onPress={() => saveCampus(c)}>
                <Text style={[s.campusChipTxt, campus===c && s.campusChipTxtOn]}>{c}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Notifications */}
        <SectionLabel title="NOTIFICATIONS" />
        <View style={s.section}>
          <Row icon="🔔" label="Push Notifications" subtitle="Real-time water quality alerts"
            right={<Switch value={pushNotifs} onValueChange={setPushNotifs} trackColor={{ false:C.border, true:C.blue }} thumbColor="white"/>}/>
          <View style={s.div}/>
          <Row icon="📧" label="Email Digests" subtitle="Daily summary of campus readings"
            right={<Switch value={emailDigest} onValueChange={setEmailDigest} trackColor={{ false:C.border, true:C.blue }} thumbColor="white"/>}/>
          <View style={s.div}/>
          <Row icon="🚨" label="SMS Critical Alerts" subtitle="SMS for UNSAFE readings only"
            right={<Switch value={criticalOnly} onValueChange={setCriticalOnly} trackColor={{ false:C.border, true:C.red }} thumbColor="white"/>}/>
          <View style={s.div}/>
          <Row icon="🔕" label="Critical Only Mode" subtitle="Suppress CAUTION notifications"
            right={<Switch value={criticalOnly} onValueChange={setCriticalOnly} trackColor={{ false:C.border, true:C.amber }} thumbColor="white"/>}/>
        </View>

        {/* Biometrics toggle */}
        {bioAvailable && (
          <>
            <SectionLabel title="SECURITY" />
            <View style={s.section}>
              <Row icon="🔒" label="Face ID / Fingerprint Lock" subtitle="Require biometrics to open the app"
                right={
                  <Switch
                    value={bioEnabled}
                    onValueChange={async (val) => {
                      setBioEnabled(val);
                      await setBiometricPreference(val);
                    }}
                    trackColor={{ false: C.border, true: C.blue }}
                    thumbColor="white"
                  />
                }
              />
            </View>
          </>
        )}

        {/* Thresholds */}
        <SectionLabel title="THRESHOLDS" />
        <View style={s.section}>
          <Row icon="⚗️" label="pH Range" subtitle={`${thresholds.ph_min} – ${thresholds.ph_max}`}
            right={<Text style={s.chevron}>›</Text>} onPress={() => setShowThresh(true)}/>
          <View style={s.div}/>
          <Row icon="⚡" label="TDS Max" subtitle={`${thresholds.tds_max} mg/L`}
            right={<Text style={s.chevron}>›</Text>} onPress={() => setShowThresh(true)}/>
          <View style={s.div}/>
          <Row icon="🌡️" label="Temperature Max" subtitle={`${thresholds.temp_max}°C`}
            right={<Text style={s.chevron}>›</Text>} onPress={() => setShowThresh(true)}/>
          <View style={s.div}/>
          <Row icon="💡" label="Turbidity Max" subtitle={`${thresholds.turbidity_max} NTU`}
            right={<Text style={s.chevron}>›</Text>} onPress={() => setShowThresh(true)}/>
          <View style={s.div}/>
          <Row icon="🔄" label="Reset to SANS 241:2015 Defaults"
            right={<Text style={s.chevron}>›</Text>}
            onPress={() => Alert.alert('Reset','Restore all thresholds to SANS 241:2015 defaults?',[
              {text:'Cancel',style:'cancel'},
              {text:'Reset',onPress:()=>setThresholds(DEFAULT_THRESHOLDS)},
            ])}/>
        </View>

        {/* Integrations */}
        <SectionLabel title="INTEGRATIONS" />
        <View style={s.section}>
          <Row icon="🌐" label="Web Dashboard" subtitle="aquasense-web-chi.vercel.app"
            right={<Text style={s.linked}>Linked ✓</Text>}/>
          <View style={s.div}/>
          <Row icon="🔗" label="API Access" subtitle="REST + WebSocket"
            right={<Text style={s.chevron}>›</Text>}
            onPress={() => Alert.alert('API Access',`Supabase URL:\n${process.env.EXPO_PUBLIC_SUPABASE_URL}`)}/>
          <View style={s.div}/>
          <Row icon="📊" label="Export Data" subtitle="Last 30 days of readings as CSV"
            right={exporting ? <ActivityIndicator size="small" color={C.blue} /> : <Text style={s.chevron}>›</Text>}
            onPress={exporting ? undefined : handleExportData}/>
        </View>

        {/* About */}
        <SectionLabel title="ABOUT" />
        <View style={s.section}>
          <Row icon="📋" label="SANS 241:2015" subtitle="South African drinking water standard"
            right={<Text style={s.chevron}>›</Text>}
            onPress={() => Alert.alert('SANS 241:2015','pH: 5.0–9.7\nTDS: ≤1200 mg/L\nTurbidity: ≤5 NTU\nTemperature: 5–25°C')}/>
          <View style={s.div}/>
          <Row icon="📄" label="Terms & Conditions" subtitle="How AquaSense UJ works and your data"
            right={<Text style={s.chevron}>›</Text>}
            onPress={() => router.push('/terms')}/>
          <View style={s.div}/>
          <Row icon="💧" label="AquaSense UJ" subtitle="Version 1.0.0 · University of Johannesburg"/>
        </View>

        <SectionLabel title="REPORT AN ISSUE" />
        <View style={s.section}>
          <Row
            icon="📝"
            label="Submit Water Issue Report"
            subtitle="Report a problem at a water point"
            right={<Text style={s.chevron}>›</Text>}
            onPress={() => router.push('/report')}
          />
        </View>

        {/* Sign out */}
        <SectionLabel title="ACCOUNT" />
        <View style={s.section}>
          <Row icon="🚪" label="Sign Out" subtitle="Return to login screen"
            danger onPress={handleSignOut}/>
        </View>

      </ScrollView>

      <ThresholdModal
        visible={showThresh}
        thresholds={thresholds}
        onClose={() => setShowThresh(false)}
        onSave={(v) => { setThresholds(v); setShowThresh(false); }}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:        { flex:1, backgroundColor: C.bg0 },
  profileHead: { backgroundColor: C.navy, padding:20, flexDirection:'row', alignItems:'center', gap:14, borderBottomWidth:0 },
  avatar:      { width:56, height:56, borderRadius:28, backgroundColor:'rgba(94,195,239,0.25)', alignItems:'center', justifyContent:'center', borderWidth:2, borderColor:'rgba(94,195,239,0.4)' },
  avatarTxt:   { fontSize:22, fontWeight:'700', color: C.blueLight },
  profileName: { fontSize:17, fontWeight:'700', color:'#ffffff', marginBottom:2 },
  profileEmail:{ fontSize:12, color:'rgba(255,255,255,0.6)', marginBottom:6 },
  badge:       { paddingHorizontal:10, paddingVertical:3, borderRadius:20, alignSelf:'flex-start' },
  badgeTxt:    { fontSize:11, fontWeight:'700' },
  sectionLabel:{ fontSize:10, fontWeight:'700', color: C.text2, textTransform:'uppercase', letterSpacing:0.8, paddingHorizontal:16, paddingTop:20, paddingBottom:8 },
  section:     { backgroundColor: C.bg2, marginHorizontal:14, borderRadius:14, borderWidth:1, borderColor: C.border, overflow:'hidden' },
  row:         { flexDirection:'row', alignItems:'center', gap:12, paddingHorizontal:14, paddingVertical:13 },
  iconBox:     { width:34, height:34, borderRadius:8, backgroundColor: C.bg3, alignItems:'center', justifyContent:'center' },
  rowLabel:    { fontSize:14, fontWeight:'500', color: C.text0 },
  rowSub:      { fontSize:11, color: C.text2, marginTop:1 },
  div:         { height:1, backgroundColor: C.border, marginLeft:60 },
  chevron:     { fontSize:20, color: C.text2 },
  linked:      { fontSize:12, fontWeight:'600', color: C.green },
  campusGrid:  { flexDirection:'row', flexWrap:'wrap', gap:8, padding:14 },
  campusChip:  { paddingHorizontal:14, paddingVertical:7, borderRadius:20, backgroundColor: C.bg3, borderWidth:1, borderColor: C.border },
  campusChipOn:{ backgroundColor:'rgba(15,160,223,0.15)', borderColor: C.blue },
  campusChipTxt:{ fontSize:12, fontWeight:'600', color: C.text2 },
  campusChipTxtOn:{ color: C.blue },
});

const tm = StyleSheet.create({
  overlay:   { flex:1, backgroundColor:'rgba(0,0,0,0.5)', justifyContent:'flex-end' },
  sheet:     { backgroundColor: C.bg2, borderTopLeftRadius:24, borderTopRightRadius:24, padding:24, paddingBottom:44 },
  title:     { fontSize:18, fontWeight:'700', color: C.text0, marginBottom:4 },
  sub:       { fontSize:12, color: C.text2, marginBottom:20 },
  fieldRow:  { flexDirection:'row', justifyContent:'space-between', alignItems:'center', paddingVertical:14, borderBottomWidth:1, borderBottomColor: C.border },
  fieldLabel:{ fontSize:14, color: C.text0, fontWeight:'500' },
  controls:  { flexDirection:'row', alignItems:'center', gap:10 },
  btn:       { width:32, height:32, backgroundColor: C.bg3, borderRadius:8, alignItems:'center', justifyContent:'center', borderWidth:1, borderColor: C.border },
  btnTxt:    { fontSize:16, color: C.text0, fontWeight:'600', lineHeight:20 },
  val:       { fontSize:15, fontWeight:'700', color: C.blue, minWidth:72, textAlign:'center' },
  btnRow:    { flexDirection:'row', gap:10, marginTop:20 },
  cancelBtn: { flex:1, backgroundColor: C.bg3, borderRadius:12, padding:14, alignItems:'center', borderWidth:1, borderColor: C.border },
  cancelTxt: { fontSize:14, fontWeight:'600', color: C.text2 },
  saveBtn:   { flex:1, backgroundColor: C.blue, borderRadius:12, padding:14, alignItems:'center' },
  saveTxt:   { fontSize:14, fontWeight:'700', color:'white' },
});
