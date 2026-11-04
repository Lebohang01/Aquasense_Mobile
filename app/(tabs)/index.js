// app/app/(tabs)/index.js — Dashboard with Realtime live updates
import AlertSummary from '@/components/AlertSummary';
import DailyReport  from '@/components/DailyReport';
import { useEffect, useState, useCallback, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, RefreshControl, ActivityIndicator, Animated, AppState,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { evaluateReading, PARAMETER_UNITS, CAMPUS_LABELS } from '@/utils/sans241';
import ImpactCard from '@/components/ImpactCard';
import AppHeader, { StatsBar, useHeaderHeight } from '@/components/AppHeader';
import { useCollapsibleHeader } from '@/hooks/useCollapsibleHeader';
import { C } from '@/lib/theme';
import { getCampusPreference } from '@/lib/campus';

function NodeCard({ node, onPress, refreshTick }) {
  const [latest,  setLatest]  = useState(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(null); // null = "not decided yet"

  // Re-fetch when parent tells us new data arrived (refreshTick changes)
  useEffect(() => {
    supabase
      .from('readings')
      .select('*')
      .eq('node_id', node.node_id)
      .order('created_at', { ascending: false })
      .limit(1)
      .then(({ data }) => {
        if (data && data.length > 0) setLatest(data[0]);
        setLoading(false);
      });
  }, [node.node_id, refreshTick]);

  const eval_ = latest ? evaluateReading({
    ph:          latest.ph,
    tds:         latest.tds,
    turbidity:   latest.turbidity,
    temperature: latest.temperature,
  }) : null;
  const isOnline = node.status === 'online';

  // Smart default: auto-expand nodes with an issue, collapse healthy ones.
  useEffect(() => {
    if (expanded === null && eval_) {
      setExpanded(eval_.status !== 'SAFE');
    } else if (expanded === null && !loading && !latest) {
      setExpanded(true);
    }
  }, [eval_, loading, latest]);

  const isExpanded = expanded === null ? false : expanded;

  return (
    <View style={s.nodeCard}>
      <TouchableOpacity
        style={s.nodeHead}
        onPress={() => setExpanded(!isExpanded)}
        activeOpacity={0.7}
      >
        <View style={{ flex: 1 }}>
          <Text style={s.nodeName}>{node.location_name}</Text>
          <Text style={s.nodeCampus}>{CAMPUS_LABELS[node.campus] || node.campus}</Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          <View style={[s.onlinePill, { backgroundColor: isOnline ? 'rgba(22,163,74,0.12)' : 'rgba(100,116,139,0.12)' }]}>
            <View style={[s.onlineDot, { backgroundColor: isOnline ? C.green : C.text2 }]} />
            <Text style={[s.onlineTxt, { color: isOnline ? C.green : C.text2 }]}>
              {isOnline ? 'Online' : 'Offline'}
            </Text>
          </View>
          {eval_ && (
            <View style={[s.statusBadge, { backgroundColor: eval_.bg }]}>
              <Text style={[s.statusBadgeTxt, { color: eval_.color }]}>
                {eval_.emoji} {eval_.status}
              </Text>
            </View>
          )}
        </View>
        <View style={s.chevronBtn}>
          <Text style={s.chevronTxt}>{isExpanded ? '▲' : '▼'}</Text>
        </View>
      </TouchableOpacity>

      {isExpanded && (
        <View style={s.nodeBody}>
          {loading ? (
            <View style={s.loadingRow}>
              <ActivityIndicator size="small" color={C.blue} />
              <Text style={s.loadingTxt}>Loading...</Text>
            </View>
          ) : latest ? (
            <View style={s.metricRow}>
              {Object.entries(PARAMETER_UNITS).map(([key, meta]) => {
                const val     = latest[key];
                const display = typeof val === 'number'
                  ? (val > 99 ? Math.round(val) : val.toFixed(key === 'ph' ? 1 : 0))
                  : '—';
                return (
                  <View key={key} style={s.metricItem}>
                    <Text style={{ fontSize: 16 }}>{meta.icon}</Text>
                    <Text style={s.metricVal}>{display}</Text>
                    <Text style={s.metricUnit}>{meta.unit || meta.label}</Text>
                  </View>
                );
              })}
            </View>
          ) : (
            <View style={s.loadingRow}>
              <Text style={s.loadingTxt}>No readings yet</Text>
            </View>
          )}

          {eval_?.issues?.length > 0 && (
            <View style={[s.issueRow, { backgroundColor: eval_.bg }]}>
              <Text style={[s.issueTxt, { color: eval_.color }]}>
                {eval_.emoji} {eval_.issues.join(', ')} out of SANS 241 range
              </Text>
            </View>
          )}

          <TouchableOpacity onPress={onPress}>
            <Text style={s.tapHint}>View full details →</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

export default function DashboardScreen() {
  const router           = useRouter();
  const [nodes,          setNodes]         = useState([]);
  const [loading,        setLoading]       = useState(true);
  const [refreshing,     setRefreshing]    = useState(false);
  const [alertCount,     setAlertCount]    = useState(0);
  const [selectedCampus, setSelectedCampus]= useState('All');
  const [error,          setError]         = useState(null);
  const [showInsights,   setShowInsights]  = useState(true);
  const [refreshTick,    setRefreshTick]   = useState(0);
  const channelRef = useRef(null);
  const lastPref   = useRef(null);

  // Default the node list to the user's campus, and follow it when they change
  // it in Settings. Only applies when the saved campus actually changed, so
  // browsing other campuses with the chips isn't undone on every visit.
  useFocusEffect(useCallback(() => {
    let active = true;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const pref = await getCampusPreference(user.id);
      if (active && pref && pref !== lastPref.current) {
        lastPref.current = pref;
        setSelectedCampus(pref);
      }
    })();
    return () => { active = false; };
  }, []));

  // Coming back to the app after leaving it: go back to the user's own campus
  // even if they had tapped "All" or another campus before leaving.
  useEffect(() => {
    const sub = AppState.addEventListener('change', async (state) => {
      if (state !== 'active') return;
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const pref = await getCampusPreference(user.id);
      if (pref) { lastPref.current = pref; setSelectedCampus(pref); }
    });
    return () => sub.remove();
  }, []);

  const HEADER_H = useHeaderHeight('home');
  const { translateY, onScroll } = useCollapsibleHeader(HEADER_H);

  const fetchNodes = useCallback(async () => {
    try {
      const { data, error: err } = await supabase
        .from('nodes')
        .select('*')
        .order('campus')
        .order('location_name');
      if (err) { setError(err.message); return; }
      setNodes(data || []);
      setError(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchAlertCount = useCallback(async () => {
    const { count } = await supabase
      .from('alerts')
      .select('id', { count: 'exact', head: true })
      .is('resolved_at', null);
    setAlertCount(count || 0);
  }, []);

  useEffect(() => {
    fetchNodes();
    fetchAlertCount();

    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
    }

    const channel = supabase
      .channel('dashboard-live-' + Date.now())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'readings' },
        () => setRefreshTick(t => t + 1))
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'alerts' },
        () => fetchAlertCount())
      .subscribe();

    channelRef.current = channel;

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchNodes();
    await fetchAlertCount();
    setRefreshTick(t => t + 1);
    setRefreshing(false);
  }, [fetchNodes, fetchAlertCount]);

  const campuses   = ['All', ...new Set(nodes.map(n => n.campus))];
  const filtered   = selectedCampus === 'All' ? nodes : nodes.filter(n => n.campus === selectedCampus);
  const onlineCount= nodes.filter(n => n.status === 'online').length;

  return (
    <SafeAreaView style={s.safe} edges={[]}>
      <AppHeader
        collapsible
        translateY={translateY}
        subtitle="SANS 241:2015 Monitor"
        rightEmoji="⚠️"
        alertCount={alertCount}
        onRightPress={() => router.push('/(tabs)/alerts')}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingTop: HEADER_H }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.blue} />}
      >
        <StatsBar stats={[
          { label: 'Nodes',    val: nodes.length },
          { label: 'Online',   val: onlineCount  },
          { label: 'Alerts',   val: alertCount   },
          { label: 'Campuses', val: [...new Set(nodes.map(n => n.campus))].length },
        ]} />

        {/* Quick Actions — compact side-by-side row */}
        <View style={s.quickActionsRow}>
          <TouchableOpacity style={s.quickAction} onPress={() => router.push('/(tabs)/history')}>
            <Text style={{ fontSize: 18 }}>📊</Text>
            <Text style={s.quickActionTxt}>History</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[s.quickAction, s.quickActionPurple]} onPress={() => router.push('/ai-assistant')}>
            <Text style={{ fontSize: 18 }}>💬</Text>
            <Text style={[s.quickActionTxt, { color: C.purple }]}>Ask AquaAI</Text>
          </TouchableOpacity>
        </View>



        {/* Impact card */}
        <View style={{ paddingHorizontal: 14, marginTop: 10 }}>
          <ImpactCard />
        </View>

        {/* Leaderboard button */}
        <TouchableOpacity onPress={() => router.push('/leaderboard')} style={s.leaderboardBtn}>
          <Text style={s.leaderboardBtnTxt}>🏆 Leaderboard</Text>
        </TouchableOpacity>

        {/* Report an issue — made directly accessible from the dashboard,
                    not buried two taps deep in Settings anymore */}
        <TouchableOpacity style={s.reportBtn} onPress={() => router.push('/report')}>
          <Text style={{ fontSize: 18 }}>📝</Text>
          <Text style={s.reportBtnTxt}>Report a Water Issue</Text>
          <Text style={s.reportBtnArrow}>›</Text>
        </TouchableOpacity>


        {/* AI Insights — collapsible section */}
        <View style={{ paddingHorizontal: 14, marginTop: 14 }}>
          <TouchableOpacity style={s.sectionHeader} onPress={() => setShowInsights(!showInsights)}>
            <Text style={s.sectionTitle}>AI Insights</Text>
            <View style={s.chevronBtn}>
              <Text style={s.chevronTxt}>{showInsights ? '▲' : '▼'}</Text>
            </View>
          </TouchableOpacity>
          {showInsights && (
            <View style={{ gap: 12, marginTop: 8 }}>
              <AlertSummary />
              <DailyReport />
            </View>
          )}
        </View>

        {/* Monitoring Nodes section */}
        <View style={{ paddingHorizontal: 14, marginTop: 18 }}>
          <View style={s.sectionHeader}>
            <Text style={s.sectionTitle}>Monitoring Nodes ({filtered.length})</Text>
          </View>
        </View>

        {/* Campus chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipsWrap} contentContainerStyle={{ paddingHorizontal: 14, gap: 6 }}>
          {campuses.map(c => (
            <TouchableOpacity key={c} style={[s.chip, selectedCampus === c && s.chipActive]} onPress={() => setSelectedCampus(c)}>
              <Text style={[s.chipTxt, selectedCampus === c && s.chipTxtActive]}>{c}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Legend */}
        <View style={s.legend}>
          {[['✅','SAFE',C.green],['⚠️','CAUTION',C.amber],['🚨','UNSAFE',C.red]].map(([e,l,c])=>(
            <View key={l} style={s.legendItem}>
              <Text style={{ fontSize: 12 }}>{e}</Text>
              <Text style={[s.legendTxt, { color: c }]}>{l}</Text>
            </View>
          ))}
          <Text style={s.legendNote}>SANS 241:2015</Text>
        </View>

        {error && (
          <View style={s.errorBox}>
            <Text style={s.errorTxt}>⚠️ {error}</Text>
            <TouchableOpacity onPress={fetchNodes}><Text style={s.retryTxt}>Tap to retry</Text></TouchableOpacity>
          </View>
        )}

        {/* Node cards */}
        <View style={{ padding: 14, gap: 10 }}>
          {loading ? (
            <View style={s.loadingCenter}>
              <ActivityIndicator size="large" color={C.blue} />
              <Text style={s.loadingCenterTxt}>Loading nodes...</Text>
            </View>
          ) : filtered.length === 0 ? (
            <View style={s.empty}>
              <Text style={{ fontSize: 40 }}>💧</Text>
              <Text style={s.emptyTxt}>No nodes on {selectedCampus} campus</Text>
            </View>
          ) : (
            filtered.map(node => (
              <NodeCard
                key={node.node_id + '-' + refreshTick}
                node={node}
                refreshTick={refreshTick}
                onPress={() => router.push(`/node/${node.node_id}`)}
              />
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:    { flex: 1, backgroundColor: C.bg0 },

  quickActionsRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, marginTop: 12 },
  quickAction:     { flex: 1, backgroundColor: 'rgba(15,160,223,0.1)', borderRadius: 10, paddingVertical: 12, alignItems: 'center', gap: 4, borderWidth: 1, borderColor: 'rgba(15,160,223,0.25)' },
  quickActionPurple: { backgroundColor: 'rgba(124,58,237,0.08)', borderColor: 'rgba(124,58,237,0.25)' },
  quickActionTxt:  { fontSize: 12, fontWeight: '700', color: C.blue },

  reportBtn:    { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(220,38,38,0.06)', borderRadius: 10, padding: 12, marginHorizontal: 14, marginTop: 8, borderWidth: 1, borderColor: 'rgba(220,38,38,0.2)' },
  reportBtnTxt: { flex: 1, fontSize: 13, fontWeight: '700', color: C.red },
  reportBtnArrow:{ fontSize: 18, color: C.red },

  leaderboardBtn:    { backgroundColor: 'rgba(217,119,6,0.08)', borderRadius: 10, padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderColor: 'rgba(217,119,6,0.25)', marginHorizontal: 14, marginTop: 8 },
  leaderboardBtnTxt: { flex: 1, fontSize: 13, fontWeight: '700', color: C.amber },

  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
  sectionTitle:  { fontSize: 13, fontWeight: '700', color: C.text0 },
  chevronBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(15,160,223,0.12)', borderWidth: 1, borderColor: 'rgba(15,160,223,0.35)', alignItems: 'center', justifyContent: 'center', marginLeft: 4 },
  chevronTxt: { fontSize: 11, fontWeight: '700', color: C.blue },

  chipsWrap:    { paddingVertical: 8 },
  chip:         { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20, backgroundColor: C.bg3, borderWidth: 1, borderColor: C.border },
  chipActive:   { backgroundColor: 'rgba(15,160,223,0.15)', borderColor: 'rgba(15,160,223,0.5)' },
  chipTxt:      { fontSize: 12, fontWeight: '600', color: C.text2 },
  chipTxtActive:{ color: C.blue },
  legend:     { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, paddingBottom: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendTxt:  { fontSize: 11, fontWeight: '600' },
  legendNote: { fontSize: 10, color: C.text2, marginLeft: 'auto' },

  nodeCard:   { backgroundColor: C.bg2, borderRadius: 14, borderWidth: 1, borderColor: C.border, overflow: 'hidden' },
  nodeHead:   { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 8 },
  nodeBody:   { paddingHorizontal: 14, paddingBottom: 14 },
  nodeName:   { fontSize: 14, fontWeight: '700', color: C.text0 },
  nodeCampus: { fontSize: 11, color: C.text2, marginTop: 2 },
  onlinePill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  onlineDot:  { width: 5, height: 5, borderRadius: 3 },
  onlineTxt:  { fontSize: 10, fontWeight: '600' },
  statusBadge:    { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, marginTop: 4 },
  statusBadgeTxt: { fontSize: 10, fontWeight: '700' },
  metricRow:  { flexDirection: 'row', justifyContent: 'space-around', backgroundColor: C.bg3, borderRadius: 10, padding: 10, marginBottom: 8 },
  metricItem: { alignItems: 'center', gap: 2 },
  metricVal:  { fontSize: 16, fontWeight: '700', color: C.text0, letterSpacing: -0.5 },
  metricUnit: { fontSize: 9, color: C.text2 },
  loadingRow:       { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, justifyContent: 'center' },
  loadingTxt:       { fontSize: 12, color: C.text2 },
  loadingCenter:    { alignItems: 'center', paddingVertical: 60, gap: 12 },
  loadingCenterTxt: { fontSize: 14, color: C.text2 },
  issueRow: { borderRadius: 8, padding: 8, marginBottom: 6 },
  issueTxt: { fontSize: 11, fontWeight: '600' },
  tapHint:  { fontSize: 11, color: C.blue, fontWeight: '600', textAlign: 'right', marginTop: 4 },
  empty:    { alignItems: 'center', padding: 48, gap: 10 },
  emptyTxt: { fontSize: 14, color: C.text2 },
  errorBox: { margin: 14, backgroundColor: 'rgba(220,38,38,0.06)', borderRadius: 10, padding: 14, borderWidth: 1, borderColor: 'rgba(220,38,38,0.25)', alignItems: 'center', gap: 6 },
  errorTxt: { fontSize: 13, color: C.red, textAlign: 'center' },
  retryTxt: { fontSize: 12, color: C.blue, fontWeight: '600' },
});
