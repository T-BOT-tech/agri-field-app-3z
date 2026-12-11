import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, Alert, StyleSheet, SafeAreaView } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { db } from '../../core/database';
import { findPossibleFarmerDuplicates } from './duplicate-matching';

export default function FarmerForm() {
  const navigation = useNavigation();
  const route = useRoute();
  const { farmerId, qrCodeHash, plotData, plotId, mappingDraftId } = route.params || {};
  const plotSaveStarted = useRef(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [possibleDuplicates, setPossibleDuplicates] = useState([]);
  const [form, setForm] = useState({ first_name: '', last_name: '', village_name: '', phone_number: '', gender: '', qr_code_hash: qrCodeHash || '' });

  useEffect(() => {
    if (!farmerId) return;
    setLoading(true);
    db.query('farmers').findOne({ farmer_id: farmerId })
      .then((farmer) => {
        if (farmer) setForm({ first_name: farmer.first_name || '', last_name: farmer.last_name || '', village_name: farmer.village_name || '', phone_number: farmer.phone_number || '', gender: farmer.gender || '', qr_code_hash: farmer.qr_code_hash || '' });
        else { Alert.alert('Error', 'Farmer not found.'); navigation.goBack(); }
      })
      .catch((err) => { console.error('Load farmer error:', err); Alert.alert('Error', 'Failed to load farmer.'); })
      .finally(() => setLoading(false));
  }, [farmerId]);

  useEffect(() => {
    if (!plotData || !farmerId || plotSaveStarted.current) return;
    plotSaveStarted.current = true;
    (async () => {
      const now = new Date().toISOString();
      const values = { farmer_id: farmerId, area_hectares: plotData.areaHectares, geometry_type: 'Polygon', geojson_data: JSON.stringify(plotData.geojson), eudr_deforestation_risk: 'UNKNOWN', sync_status: 'PENDING', updated_at: now };
      const stablePlotId = plotId || `plot_${mappingDraftId || `new-${Date.now()}`}`;
      await db.savePlotAndDeleteMappingDraft({ ...values, plot_id: stablePlotId, version: 1, created_at: now }, mappingDraftId, farmerId, Boolean(plotId));
      Alert.alert('Plot Saved', `Boundary saved locally · ${plotData.areaHectares.toFixed(4)} ha`);
    })().catch(err => { plotSaveStarted.current = false; Alert.alert('Plot save failed', String(err?.message || err)); });
  }, [plotData, farmerId, plotId]);

  const handleChange = (field, value) => {
    setPossibleDuplicates([]);
    setForm((prev) => ({ ...prev, [field]: value }));
  };
  const handleSave = async (confirmedDistinct = false) => {
    if (!form.first_name.trim()) return Alert.alert('Validation', 'A preferred name is required.');
    setSaving(true);
    try {
      if (!farmerId && !confirmedDistinct) {
        const existing = await db.query('farmers').find({ deleted_at: null });
        const matches = findPossibleFarmerDuplicates(existing || [], form);
        if (matches.length) {
          setPossibleDuplicates(matches);
          setSaving(false);
          return;
        }
      }
      const now = new Date().toISOString();
      const data = {
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim() || null,
        village_name: form.village_name.trim() || null,
        phone_number: form.phone_number.trim() || null,
        gender: form.gender || null,
        qr_code_hash: form.qr_code_hash.trim() || null,
        updated_at: now,
      };
      if (farmerId) {
        await db.query('farmers').update({ farmer_id: farmerId }, { ...data, sync_status: 'PENDING' });
        Alert.alert('Saved locally', 'Farmer changes are saved on this device and queued for sync.');
      } else {
        const newFarmerId = `farmer_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        await db.query('farmers').insert({ ...data, farmer_id: newFarmerId, created_at: now, sync_status: 'PENDING', deleted_at: null });
        Alert.alert('Saved locally', 'Farmer record is saved on this device and queued for sync.');
      }
      navigation.goBack();
    } catch (err) {
      console.error('Save error:', err);
      Alert.alert('Save failed', String(err?.message || 'Unable to save farmer.'));
    } finally { setSaving(false); }
  };

  if (loading) return <SafeAreaView style={styles.center}><ActivityIndicator size="large" /><Text style={{ marginTop: 12 }}>Loading farmer…</Text></SafeAreaView>;
  const field = (label, key, placeholder, props = {}) => <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput style={styles.input} value={form[key]} onChangeText={(value) => handleChange(key, value)} placeholder={placeholder} placeholderTextColor="#7b8a80" {...props} /></View>;

  return <SafeAreaView style={styles.container}><ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
    <Text style={styles.eyebrow}>FARMER REGISTRATION · OFFLINE READY</Text>
    <Text style={styles.title}>{farmerId ? 'Update farmer' : 'Register farmer'}</Text>
    <Text style={styles.intro}>Register the person using the information available during this visit. A phone, government ID, QR code or farmer account is not required.</Text>
    {field('Preferred name *', 'first_name', 'Name the farmer uses')}
    {field('Family name (optional)', 'last_name', 'Add if provided')}
    {field('Locality / village (optional)', 'village_name', 'Village, kebele or locality')}
    {field('Phone number (optional)', 'phone_number', '+251…', { keyboardType: 'phone-pad' })}
    <View style={styles.field}><Text style={styles.label}>Gender (optional)</Text><View style={styles.genderRow}>{['M', 'F', 'O'].map((g) => <TouchableOpacity key={g} style={[styles.genderButton, form.gender === g && styles.genderButtonActive]} onPress={() => handleChange('gender', form.gender === g ? '' : g)}><Text style={[styles.genderText, form.gender === g && styles.genderTextActive]}>{g === 'M' ? 'Male' : g === 'F' ? 'Female' : 'Other'}</Text></TouchableOpacity>)}</View></View>
    <View style={styles.field}><Text style={styles.label}>QR reference (optional)</Text><Text style={styles.helper}>{form.qr_code_hash ? 'A QR reference is attached.' : 'You can add a QR reference later; it is not an identity requirement.'}</Text><TouchableOpacity style={styles.scanButton} onPress={() => navigation.navigate('QRScanner', { returnTo: 'FarmerForm' })}><Text style={styles.scanButtonText}>Scan QR code</Text></TouchableOpacity></View>
    {farmerId && <><TouchableOpacity style={styles.scanButton} onPress={() => navigation.navigate('MapView', { farmerId })}><Text style={styles.scanButtonText}>Map a plot boundary</Text></TouchableOpacity><TouchableOpacity style={styles.scanButton} onPress={() => navigation.navigate('FormRenderer', { farmerId })}><Text style={styles.scanButtonText}>Start field survey</Text></TouchableOpacity><TouchableOpacity style={styles.evidenceButton} onPress={() => navigation.navigate('EvidenceCapture', { entityType: 'FARMER', entityId: farmerId, evidenceType: 'PHOTO' })}><Text style={styles.evidenceButtonText}>Capture farmer evidence</Text></TouchableOpacity></>}
    {possibleDuplicates.length > 0 && <View style={styles.duplicatePanel}>
      <Text style={styles.duplicateTitle}>Review possible matches</Text>
      <Text style={styles.duplicateIntro}>These records share a strong reference or a name-and-locality combination. They may be the same person, but this is not proof. No records have been merged.</Text>
      {possibleDuplicates.map((match) => <View key={match.farmer_id} style={styles.duplicateCard}>
        <Text style={styles.duplicateName}>{[match.first_name, match.last_name].filter(Boolean).join(' ') || 'Unnamed farmer'}</Text>
        <Text style={styles.duplicateMeta}>{match.village_name || 'Locality not recorded'}{match.phone_number ? ' · ' + match.phone_number : ''}</Text>
        <Text style={styles.duplicateReason}>{match.matchReasons.join(' · ')}</Text>
        <TouchableOpacity style={styles.duplicateOpen} onPress={() => navigation.navigate('FarmerProfile', { farmerId: match.farmer_id })}><Text style={styles.duplicateOpenText}>Review existing record</Text></TouchableOpacity>
      </View>)}
      <TouchableOpacity style={styles.distinctButton} onPress={() => handleSave(true)} disabled={saving}><Text style={styles.distinctButtonText}>These are different people — continue</Text></TouchableOpacity>
      <TouchableOpacity style={styles.cancelReview} onPress={() => setPossibleDuplicates([])}><Text style={styles.cancelReviewText}>Return to registration</Text></TouchableOpacity>
    </View>}
    <TouchableOpacity style={[styles.saveButton, saving && styles.saveButtonDisabled]} onPress={() => handleSave(false)} disabled={saving}><Text style={styles.saveButtonText}>{saving ? 'Saving…' : farmerId ? 'Save changes' : 'Review and save farmer'}</Text></TouchableOpacity>
    <TouchableOpacity testID="farmer-form-cancel" style={styles.cancelButton} onPress={() => navigation.goBack()}><Text style={styles.cancelButtonText}>Cancel</Text></TouchableOpacity>
  </ScrollView></SafeAreaView>;
}
const styles = StyleSheet.create({
 container:{flex:1,backgroundColor:'#f5f7f5'},center:{flex:1,justifyContent:'center',alignItems:'center'},scroll:{padding:20,paddingBottom:88},
 eyebrow:{fontSize:10,fontWeight:'800',letterSpacing:1,color:'#287447'},title:{fontSize:25,fontWeight:'800',color:'#19392d',marginTop:6,marginBottom:8},
 intro:{fontSize:13,lineHeight:19,color:'#68766f',marginBottom:17},field:{marginBottom:15},label:{fontSize:13,fontWeight:'700',color:'#34483a',marginBottom:6},
 input:{backgroundColor:'#fff',borderRadius:9,paddingHorizontal:14,paddingVertical:12,fontSize:15,borderColor:'#dfe7e0',borderWidth:1,color:'#19392d'},
 helper:{fontSize:11,color:'#68766f',marginBottom:7},duplicatePanel:{marginTop:16,padding:14,borderRadius:12,backgroundColor:'#fff4d9',borderWidth:1,borderColor:'#ead6a4'},duplicateTitle:{fontSize:15,fontWeight:'800',color:'#76520c'},duplicateIntro:{fontSize:11,lineHeight:16,color:'#76520c',marginTop:5},duplicateCard:{backgroundColor:'#fff',padding:12,borderRadius:9,marginTop:9},duplicateName:{fontSize:13,fontWeight:'800',color:'#19392d'},duplicateMeta:{fontSize:11,color:'#68766f',marginTop:3},duplicateReason:{fontSize:11,color:'#805b12',fontWeight:'700',marginTop:6},duplicateOpen:{alignSelf:'flex-start',paddingVertical:8},duplicateOpenText:{fontSize:12,fontWeight:'800',color:'#287447'},distinctButton:{backgroundColor:'#287447',padding:12,borderRadius:9,alignItems:'center',marginTop:12},distinctButtonText:{fontSize:12,fontWeight:'800',color:'#fff'},cancelReview:{padding:10,alignItems:'center'},cancelReviewText:{fontSize:12,color:'#76520c',fontWeight:'700'},genderRow:{flexDirection:'row',gap:8},genderButton:{paddingVertical:10,paddingHorizontal:17,borderRadius:20,backgroundColor:'#e9efea'},genderButtonActive:{backgroundColor:'#287447'},genderText:{fontSize:13,color:'#34483a'},genderTextActive:{color:'#fff',fontWeight:'700'},
 scanButton:{marginTop:7,backgroundColor:'#e9f3ec',paddingVertical:11,paddingHorizontal:15,borderRadius:9,alignSelf:'flex-start'},scanButtonText:{color:'#287447',fontWeight:'700',fontSize:13},
 evidenceButton:{marginTop:9,backgroundColor:'#e9f3ec',paddingVertical:11,paddingHorizontal:15,borderRadius:9,alignSelf:'flex-start'},evidenceButtonText:{color:'#287447',fontWeight:'700'},
 saveButton:{backgroundColor:'#287447',paddingVertical:14,borderRadius:9,alignItems:'center',marginTop:18},saveButtonDisabled:{opacity:0.6},saveButtonText:{color:'#fff',fontWeight:'800',fontSize:15},
 cancelButton:{marginTop:10,paddingVertical:13,alignItems:'center'},cancelButtonText:{color:'#68766f',fontSize:14}
});
