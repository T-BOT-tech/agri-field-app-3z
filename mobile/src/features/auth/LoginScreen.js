import React, { useEffect, useState } from 'react';
import { ActivityIndicator, SafeAreaView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { beginOidcLogin } from '../../core/oidc-client';
import { isOidcConfigured } from '../../core/oidc-config';

export default function LoginScreen({ initialError = null, onLoginStart, onDemoStart }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(initialError);
  const configured = isOidcConfigured();
  useEffect(() => { setError(initialError); }, [initialError]);
  async function startLogin() {
    setLoading(true); setError(null);
    try { await onLoginStart?.(); await beginOidcLogin(); }
    catch (cause) { setError(String(cause?.message || cause)); }
    finally { setLoading(false); }
  }
  async function startDemo() {
    if (!onDemoStart || loading) return;
    setLoading(true); setError(null);
    try { await onDemoStart(); }
    catch (cause) { setError(String(cause?.message || cause)); }
    finally { setLoading(false); }
  }
  return (
    <SafeAreaView testID="screen-login" style={styles.container}>
      <StatusBar backgroundColor="#F7F8F5" barStyle="dark-content" />
      <View style={styles.content}>
        <Text style={styles.brand}>AGRI FIELD</Text>
        <Text style={styles.title}>Field work, even offline.</Text>
        <Text style={styles.description}>Sign in with your organization account to access your assigned projects and field records.</Text>
        {!configured && <Text style={styles.warning}>Sign-in is not configured. Set EXPO_PUBLIC_OIDC_ISSUER, EXPO_PUBLIC_OIDC_CLIENT_ID and EXPO_PUBLIC_OIDC_REDIRECT_URI in the app build environment.</Text>}
        {!!error && <Text accessibilityRole='alert' style={styles.error}>{error}</Text>}
        <TouchableOpacity accessibilityRole='button' disabled={!configured || loading} onPress={startLogin} style={[styles.button, (!configured || loading) && styles.disabled]}>
          {loading ? <ActivityIndicator color='#fff' /> : <Text style={styles.buttonText}>Sign in</Text>}
        </TouchableOpacity>
        {!!onDemoStart && <TouchableOpacity testID="demo-entry" accessibilityRole='button' disabled={loading} onPress={startDemo} style={[styles.demoButton, loading && styles.disabled]}>{loading ? <ActivityIndicator color='#247a43' /> : <Text style={styles.demoButtonText}>Explore demo (local sample data)</Text>}</TouchableOpacity>}
        <Text style={styles.footer}>Project access is verified by the server. Demo data stays on this device and is never synced.</Text>
      </View>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F8F5', justifyContent: 'center', padding: 24 },
  content: { width: '100%', maxWidth: 440, alignSelf: 'center' },
  brand: { color: '#247a43', fontSize: 13, fontWeight: '800', letterSpacing: 2, marginBottom: 18 },
  title: { color: '#17251b', fontSize: 30, lineHeight: 36, fontWeight: '800', marginBottom: 12 },
  description: { color: '#526157', fontSize: 16, lineHeight: 24, marginBottom: 28 },
  warning: { color: '#805b12', backgroundColor: '#fff4d6', padding: 12, borderRadius: 10, marginBottom: 16, lineHeight: 20 },
  error: { color: '#a32222', marginBottom: 16 },
  button: { backgroundColor: '#247a43', paddingVertical: 16, borderRadius: 12, alignItems: 'center' },
  disabled: { opacity: 0.5 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  demoButton: { backgroundColor: '#e6f4ea', borderColor: '#247a43', borderWidth: 1, paddingVertical: 14, borderRadius: 12, alignItems: 'center', marginTop: 14 },
  demoButtonText: { color: '#247a43', fontSize: 15, fontWeight: '700' },
  footer: { color: '#6a766e', textAlign: 'center', marginTop: 24, fontSize: 12, lineHeight: 18 },
});
