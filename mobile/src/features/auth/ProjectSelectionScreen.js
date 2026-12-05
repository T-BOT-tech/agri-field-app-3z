import React from 'react';
import { ActivityIndicator, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function ProjectSelectionScreen({ projects = [], error, loading = false, onSelectProject, onLogout }) {
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>WORKSPACE</Text>
        <Text style={styles.title}>Choose your project</Text>
        <Text style={styles.description}>Your project determines which field records and work queues you can access. Choose the project you are working in now.</Text>
        {!!error && <Text accessibilityRole='alert' style={styles.error}>{error}</Text>}
        {projects.length === 0 ? (
          <View style={styles.empty}><Text style={styles.emptyTitle}>No active projects available</Text><Text style={styles.emptyText}>Ask your organization administrator to grant you access to an active project, then sign in again.</Text></View>
        ) : projects.map(project => (
          <TouchableOpacity key={String(project.id)} accessibilityRole='button' disabled={loading} style={styles.project} onPress={() => onSelectProject?.(project.id)}>
            <View style={styles.projectText}><Text style={styles.projectName}>{project.name || 'Unnamed project'}</Text>{!!project.project_type && <Text style={styles.projectType}>{String(project.project_type).replace(/_/g, ' ')}</Text>}</View>
            {loading ? <ActivityIndicator color='#247a43' /> : <Text style={styles.choose}>Choose</Text>}
          </TouchableOpacity>
        ))}
        <TouchableOpacity accessibilityRole='button' onPress={onLogout} style={styles.logout}><Text style={styles.logoutText}>Sign out</Text></TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f7f2' },
  content: { padding: 22, paddingTop: 36, maxWidth: 560, width: '100%', alignSelf: 'center' },
  eyebrow: { color: '#247a43', fontWeight: '800', letterSpacing: 1.8, fontSize: 12, marginBottom: 10 },
  title: { color: '#17251b', fontSize: 28, fontWeight: '800', marginBottom: 10 },
  description: { color: '#526157', fontSize: 15, lineHeight: 22, marginBottom: 22 },
  error: { color: '#a32222', marginBottom: 14 },
  project: { backgroundColor: '#fff', borderRadius: 12, padding: 18, marginBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: '#dce5dc' },
  projectText: { flex: 1, paddingRight: 12 },
  projectName: { color: '#17251b', fontWeight: '700', fontSize: 16 },
  projectType: { color: '#6a766e', fontSize: 12, marginTop: 5, textTransform: 'capitalize' },
  choose: { color: '#247a43', fontWeight: '700' },
  empty: { backgroundColor: '#fff', borderRadius: 12, padding: 18 },
  emptyTitle: { color: '#17251b', fontWeight: '700', fontSize: 16, marginBottom: 8 },
  emptyText: { color: '#526157', lineHeight: 21 },
  logout: { padding: 16, alignItems: 'center', marginTop: 12 },
  logoutText: { color: '#a32222', fontWeight: '700' },
});
