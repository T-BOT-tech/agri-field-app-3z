import React from 'react';
import { SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';



export default function HomeDashboard({ navigation, demoMode = false }) {
  const modules = [
    { title: 'Farmers', detail: 'Register, search and update farmer profiles', route: 'FarmerList', icon: '👩🏽‍🌾' },
    { title: 'Field mapping', detail: 'Browse saved plots and map a farmer’s field boundary', route: 'PlotWorkspace', icon: '🗺️' },
    { title: 'Surveys', detail: 'Open saved surveys or start one from a farmer profile', route: 'SurveyList', icon: '📝' },
    { title: 'Evidence capture', detail: 'Capture photos from a farmer, plot or survey', route: 'FarmerList', icon: '📷' },
    { title: 'Sync review', detail: demoMode ? 'Inspect local-only queued work' : 'Review server conflicts and queued changes', route: demoMode ? 'LocalQueue' : 'SyncConflicts', icon: '🔄' },
    { title: 'Settings', detail: 'Device, project and demo information', route: 'Settings', icon: '⚙️' },
  ];
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>AGRI FIELD</Text>
        <Text style={styles.title}>Field workspace</Text>
        <Text style={styles.subtitle}>Your field activities, records and tools in one place.</Text>
        {demoMode && <View style={styles.banner}><Text style={styles.bannerText}>DEMO MODE · SAMPLE DATA ONLY · OFFLINE</Text></View>}
        <View style={styles.summary}>
          <Text style={styles.summaryTitle}>Get started</Text>
          <Text style={styles.summaryText}>Select a tool below. Mapping, surveys and evidence are opened in the context of a farmer or field record.</Text>
        </View>
        <View style={styles.grid}>
          {modules.map(item => (
            <TouchableOpacity key={item.title} accessibilityRole="button" style={styles.card} onPress={() => navigation.navigate(item.route)}>
              <Text style={styles.icon}>{item.icon}</Text>
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Text style={styles.cardText}>{item.detail}</Text>
              <Text style={styles.open}>Open ›</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
      <View style={styles.nav}>
        <TouchableOpacity style={styles.navItem} onPress={() => navigation.navigate('Home')}><Text style={styles.navActive}>⌂  Home</Text></TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => navigation.navigate('FarmerList')}><Text style={styles.navText}>♙  Farmers</Text></TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => navigation.navigate('SurveyList')}><Text style={styles.navText}>▤  Surveys</Text></TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => navigation.navigate('Settings')}><Text style={styles.navText}>⚙  More</Text></TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f7f2' },
  content: { padding: 20, paddingBottom: 28 },
  eyebrow: { color: '#247a43', fontWeight: '800', letterSpacing: 2, fontSize: 12, marginTop: 10 },
  title: { color: '#17251b', fontSize: 30, fontWeight: '800', marginTop: 8 },
  subtitle: { color: '#526157', fontSize: 15, lineHeight: 22, marginTop: 6, marginBottom: 18 },
  banner: { backgroundColor: '#fff1cc', borderRadius: 9, padding: 11, marginBottom: 16 },
  bannerText: { color: '#805b12', fontSize: 11, fontWeight: '800', textAlign: 'center' },
  summary: { backgroundColor: '#e5f1e7', borderRadius: 14, padding: 16, marginBottom: 16 },
  summaryTitle: { color: '#1e3a2f', fontSize: 17, fontWeight: '800' },
  summaryText: { color: '#526157', fontSize: 13, lineHeight: 19, marginTop: 5 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: { width: '48%', minHeight: 164, backgroundColor: '#fff', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#e7ebe7' },
  icon: { fontSize: 24, marginBottom: 10 },
  cardTitle: { color: '#1e3a2f', fontSize: 15, fontWeight: '800' },
  cardText: { color: '#68756c', fontSize: 12, lineHeight: 17, marginTop: 5, flex: 1 },
  open: { color: '#247a43', fontSize: 13, fontWeight: '800', marginTop: 10 },
  nav: { flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e5e9e5', paddingVertical: 12, paddingHorizontal: 4 },
  navItem: { flex: 1, alignItems: 'center' },
  navText: { color: '#657168', fontSize: 12, fontWeight: '600' },
  navActive: { color: '#247a43', fontSize: 12, fontWeight: '800' },
});