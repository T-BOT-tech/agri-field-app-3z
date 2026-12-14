import React,{useCallback,useState} from 'react';
import {View,Text,TextInput,ScrollView,TouchableOpacity,StyleSheet,SafeAreaView,Alert,ActivityIndicator} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {db} from '../../core/database';
import {isValidOptionalISODate, isValidOptionalISODatePeriod} from './date-validation';

const RELATIONSHIPS=[
 {value:'OPERATOR_MANAGER',label:'Operator / manager'},
 {value:'TENANT_LESSEE',label:'Tenant / lessee'},
 {value:'OWNER_REPORTED',label:'Owner (as reported)'},
 {value:'HOUSEHOLD',label:'Family / household association'},
 {value:'OTHER',label:'Other'},
];
const CYCLE_STATES=['PLANNED','PLANTED','GROWING','HARVESTED','CLOSED'];
const UNITS=['kg','quintal','tonne','crate','litre','piece'];
const makeId=(prefix)=>`${prefix}_${Date.now()}_${Math.random().toString(36).slice(2,8)}`;
const clean=(value)=>String(value||'').trim();
const todayISO=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
const recordStateLabel=(state)=>state==='SYNCED'?'SYNCED':['FAILED','REJECTED','CONFLICT'].includes(state)?'NEEDS ATTENTION':state==='PENDING_SYNC'?'PENDING SYNC':'STATUS UNKNOWN';
const numberOrNull=(value)=>clean(value)===''?null:Number(value);

function Field({label,value,onChange,placeholder,keyboardType='default',multiline=false}) {
 return <View style={s.field}><Text style={s.label}>{label}</Text><TextInput testID={`farm-field-${label.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}`} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor="#7b8a80" keyboardType={keyboardType} multiline={multiline} style={[s.input,multiline&&s.multiline]}/></View>;
}
function ChoiceRow({items,value,onChange}) {
 return <View style={s.choiceRow}>{items.map(item=>{const key=typeof item==='string'?item:item.value;const label=typeof item==='string'?item:item.label;return <TouchableOpacity key={String(key??'none')} onPress={()=>onChange(key)} style={[s.choice,value===key&&s.choiceActive]}><Text style={[s.choiceText,value===key&&s.choiceTextActive]}>{label}</Text></TouchableOpacity>;})}</View>;
}
function Empty({title,detail}) {return <View style={s.empty}><Text style={s.emptyTitle}>{title}</Text><Text style={s.muted}>{detail}</Text></View>;}

export default function FarmWorkspaceScreen({route,navigation}) {
 const {farmerId,farmerName, farmId:initialFarmId}=route.params||{};
 const [farms,setFarms]=useState([]),[relationships,setRelationships]=useState([]),[plots,setPlots]=useState([]),[farmPlots,setFarmPlots]=useState([]),[cycles,setCycles]=useState([]),[production,setProduction]=useState([]);
 const [selectedFarmId,setSelectedFarmId]=useState(initialFarmId||null),[tab,setTab]=useState('Overview'),[loading,setLoading]=useState(true);
 const [farmName,setFarmName]=useState(''),[localReference,setLocalReference]=useState(''),[locality,setLocality]=useState(''),[adminArea,setAdminArea]=useState(''),[countryCode,setCountryCode]=useState('ET'),[area,setArea]=useState(''),[areaSource,setAreaSource]=useState(''),[latitude,setLatitude]=useState(''),[longitude,setLongitude]=useState(''),[farmNotes,setFarmNotes]=useState('');
 const [relationship,setRelationship]=useState('OPERATOR_MANAGER'),[relationshipSource,setRelationshipSource]=useState(''),[relationshipFrom,setRelationshipFrom]=useState(''),[relationshipTo,setRelationshipTo]=useState(''),[relationshipNotes,setRelationshipNotes]=useState('');
 const [plotToLink,setPlotToLink]=useState(null),[existingFarmToLink,setExistingFarmToLink]=useState(null);
 const [crop,setCrop]=useState(''),[variety,setVariety]=useState(''),[season,setSeason]=useState(''),[plantingDate,setPlantingDate]=useState(''),[expectedHarvest,setExpectedHarvest]=useState(''),[actualHarvest,setActualHarvest]=useState(''),[cycleStatus,setCycleStatus]=useState('PLANNED'),[cyclePlotId,setCyclePlotId]=useState(null),[cycleNotes,setCycleNotes]=useState('');
 const [product,setProduct]=useState(''),[quantity,setQuantity]=useState(''),[unit,setUnit]=useState('kg'),[recordType,setRecordType]=useState('ESTIMATE'),[quality,setQuality]=useState(''),[periodStart,setPeriodStart]=useState(''),[periodEnd,setPeriodEnd]=useState(''),[productionSource,setProductionSource]=useState(''),[productionNotes,setProductionNotes]=useState(''),[productionCycleId,setProductionCycleId]=useState(null);

 const load=useCallback(async()=>{
  setLoading(true);
  try {
   const [allFarms,allRelationships,farmerPlots,allFarmPlots,allCycles,allProduction]=await Promise.all([
    db.query('farms').find({}),db.query('farmer_farms').find(farmerId?{farmer_id:farmerId}:{}),
    db.query('plots').find(farmerId?{farmer_id:farmerId}:{}),db.query('farm_plots').find({}),
    db.query('crop_cycles').find({}),db.query('production_records').find({})
   ]);
   const scopedFarms=allFarms||[];
   setFarms(scopedFarms);setRelationships(allRelationships||[]);setPlots(farmerPlots||[]);setFarmPlots(allFarmPlots||[]);setCycles(allCycles||[]);setProduction(allProduction||[]);
   const next=selectedFarmId&&scopedFarms.some(x=>x.farm_id===selectedFarmId)?selectedFarmId:(allRelationships?.[0]?.farm_id||scopedFarms[0]?.farm_id||null);
   setSelectedFarmId(next);
  } catch(error) {Alert.alert('Farm records unavailable',String(error?.message||error));}
  finally {setLoading(false);}
 },[farmerId,selectedFarmId]);
 useFocusEffect(useCallback(()=>{void load();},[load]));

 const selectedFarm=farms.find(x=>x.farm_id===selectedFarmId)||null;
 const selectedRelationship=relationships.find(x=>x.farm_id===selectedFarmId&&x.valid_to==null)||relationships.find(x=>x.farm_id===selectedFarmId)||null;
 const farmerRelationshipsForFarm=relationships.filter(x=>x.farm_id===selectedFarmId);
 const linkedPlots=farmPlots.filter(x=>x.farm_id===selectedFarmId&&x.valid_to==null);
 const farmPlotHistory=farmPlots.filter(x=>x.farm_id===selectedFarmId&&x.valid_to!=null);
 const activePlotIds=new Set(farmPlots.filter(x=>x.valid_to==null).map(x=>x.plot_id));
 const selectedCycles=cycles.filter(x=>x.farm_id===selectedFarmId);
 const selectedProduction=production.filter(x=>x.farm_id===selectedFarmId);
 // Match the linkPlot guard: a plot with any active farm link is not available here.
 const availablePlots=plots.filter(x=>!activePlotIds.has(x.plot_id));

 const resetFarmForm=()=>{setFarmName('');setLocalReference('');setLocality('');setAdminArea('');setCountryCode('ET');setArea('');setAreaSource('');setLatitude('');setLongitude('');setFarmNotes('');setRelationship('OPERATOR_MANAGER');setRelationshipSource('');setRelationshipFrom('');setRelationshipTo('');setRelationshipNotes('');};
 const startEditFarm=()=>{
  if(!selectedFarm)return;
  setFarmName(selectedFarm.farm_name||'');setLocalReference(selectedFarm.local_reference||'');setLocality(selectedFarm.locality||'');
  setAdminArea(selectedFarm.administrative_area||'');setCountryCode(selectedFarm.country_code||'ET');setArea(selectedFarm.approximate_area_ha==null?'':String(selectedFarm.approximate_area_ha));
  setAreaSource(selectedFarm.area_source||'');setLatitude(selectedFarm.latitude==null?'':String(selectedFarm.latitude));setLongitude(selectedFarm.longitude==null?'':String(selectedFarm.longitude));setFarmNotes(selectedFarm.notes||'');setTab('Edit farm');
 };
 const saveFarmChanges=async()=>{
  if(!selectedFarmId||!selectedFarm)return Alert.alert('Farm required','Select a farm before editing.');
  if(!clean(farmName)&&!clean(localReference))return Alert.alert('Farm reference required','Enter a farm name or a local reference.');
  if(area.trim()&&(!Number.isFinite(Number(area))||Number(area)<=0))return Alert.alert('Check farm area','Enter a positive approximate area in hectares.');
  if(latitude.trim()&&(!Number.isFinite(Number(latitude))||Math.abs(Number(latitude))>90))return Alert.alert('Check latitude','Enter a valid latitude.');
  if(longitude.trim()&&(!Number.isFinite(Number(longitude))||Math.abs(Number(longitude))>180))return Alert.alert('Check longitude','Enter a valid longitude.');
  try{
   await db.query('farms').update({farm_id:selectedFarmId},{farm_name:clean(farmName)||null,local_reference:clean(localReference)||null,locality:clean(locality)||null,administrative_area:clean(adminArea)||null,country_code:clean(countryCode).toUpperCase()||null,approximate_area_ha:numberOrNull(area),area_source:clean(areaSource)||null,latitude:numberOrNull(latitude),longitude:numberOrNull(longitude),notes:clean(farmNotes)||null,updated_at:new Date().toISOString()});
   setTab('Overview');await load();Alert.alert('Farm changes saved','Changes are stored locally and queued for synchronization.');
  }catch(error){Alert.alert('Farm changes not saved',String(error?.message||error));}
 };
 const endFarmerRelationship=(row)=>{
  const today=todayISO();
  if(row.valid_from&&row.valid_from>today)return Alert.alert('Future relationship','This relationship starts after today. It cannot be ended before its effective start date.');
  Alert.alert('End farmer relationship?','This closes the selected relationship from today. It does not delete the farmer or farm record.',[
   {text:'Cancel',style:'cancel'},
   {text:'End relationship',style:'destructive',onPress:async()=>{try{await db.query('farmer_farms').update({relationship_id:row.relationship_id},{valid_to:today,updated_at:new Date().toISOString()});await load();}catch(error){Alert.alert('Relationship not updated',String(error?.message||error));}}}
  ]);
 };
 const endFarmPlotLink=(row)=>{
  const today=todayISO();
  if(row.valid_from&&row.valid_from>today)return Alert.alert('Future plot link','This plot link starts after today. It cannot be ended before its effective start date.');
  Alert.alert('End plot-to-farm link?','This closes the current association. The plot boundary and its farmer record are not deleted or reassigned.',[
   {text:'Cancel',style:'cancel'},
   {text:'End link',style:'destructive',onPress:async()=>{try{await db.query('farm_plots').update({farm_plot_id:row.farm_plot_id},{valid_to:today,updated_at:new Date().toISOString()});await load();}catch(error){Alert.alert('Plot link not updated',String(error?.message||error));}}}
  ]);
 };
 const saveFarm=async()=>{
  if(!farmerId)return Alert.alert('Farmer required','Open this workspace from a farmer profile to record a farmer–farm relationship.');
  if(!clean(farmName)&&!clean(localReference))return Alert.alert('Farm reference required','Enter a farm name or a local reference.');
  if(area.trim()&&(!Number.isFinite(Number(area))||Number(area)<=0))return Alert.alert('Check farm area','Enter a positive approximate area in hectares.');
  if(latitude.trim()&&(!Number.isFinite(Number(latitude))||Math.abs(Number(latitude))>90))return Alert.alert('Check latitude','Enter a valid latitude.');
  if(longitude.trim()&&(!Number.isFinite(Number(longitude))||Math.abs(Number(longitude))>180))return Alert.alert('Check longitude','Enter a valid longitude.');
  if(!isValidOptionalISODatePeriod(relationshipFrom,relationshipTo))return Alert.alert('Check relationship dates','Use valid YYYY-MM-DD dates and ensure the end is not before the start.');
  const id=makeId('farm');
  try {
   await db.createFarmWithRelationship(
    {farm_id:id,farm_name:clean(farmName)||null,local_reference:clean(localReference)||null,locality:clean(locality)||null,administrative_area:clean(adminArea)||null,country_code:clean(countryCode).toUpperCase()||null,approximate_area_ha:numberOrNull(area),area_source:clean(areaSource)||null,latitude:numberOrNull(latitude),longitude:numberOrNull(longitude),notes:clean(farmNotes)||null},
    {relationship_id:makeId('farmerfarm'),farmer_id:farmerId,farm_id:id,relationship_type:relationship,valid_from:clean(relationshipFrom)||null,valid_to:clean(relationshipTo)||null,source:clean(relationshipSource)||null,notes:clean(relationshipNotes)||null}
   );
   resetFarmForm();setTab('Overview');await load();setSelectedFarmId(id);
   Alert.alert('Saved on this device','Farm and farmer relationship were saved together and queued for synchronization. Server confirmation is still pending.');
  } catch(error){Alert.alert('Could not save farm',String(error?.message||error));}
 };
 const linkExistingFarm=async()=>{
  if(!farmerId)return Alert.alert('Farmer required','Open this workspace from a farmer profile to create a farmer–farm relationship.');
  if(!existingFarmToLink)return Alert.alert('Select a farm','Choose an existing farm in this project.');
  if(!isValidOptionalISODatePeriod(relationshipFrom,relationshipTo))return Alert.alert('Check relationship dates','Use valid YYYY-MM-DD dates and ensure the end is not before the start.');
  try {
   const existing=await db.query('farmer_farms').find({farmer_id:farmerId,farm_id:existingFarmToLink,relationship_type:relationship});
   if((existing||[]).some(x=>x.valid_to==null))return Alert.alert('Relationship already active','This farmer already has an active relationship of this type with this farm.');
   await db.query('farmer_farms').insert({
    relationship_id:makeId('farmerfarm'),farmer_id:farmerId,farm_id:existingFarmToLink,
    relationship_type:relationship,valid_from:clean(relationshipFrom)||null,valid_to:clean(relationshipTo)||null,
    source:clean(relationshipSource)||null,notes:clean(relationshipNotes)||null,
    record_state:'PENDING_SYNC',version:1,created_at:new Date().toISOString(),updated_at:new Date().toISOString()
   });
   await load();setSelectedFarmId(existingFarmToLink);setTab('Overview');
   Alert.alert('Relationship saved','The existing farm is now associated with this farmer in the active project database and queued for synchronization. Server confirmation is still pending.');
  } catch(error){Alert.alert('Relationship not saved',String(error?.message||error));}
 };
 const linkPlot=async()=>{
  if(!selectedFarmId||!plotToLink)return Alert.alert('Select a plot','Choose an existing plot to link to this farm.');
  const existing=farmPlots.find(x=>x.plot_id===plotToLink&&x.valid_to==null);
  if(existing&&existing.farm_id!==selectedFarmId)return Alert.alert('Plot already linked','This plot is already linked to another farm. Review that farm relationship before changing it; no reassignment was made.');
  try {
   if(!existing)await db.query('farm_plots').insert({farm_plot_id:makeId('farmplot'),farm_id:selectedFarmId,plot_id:plotToLink,source:'FIELD_TEAM_RECORDED',notes:null,record_state:'PENDING_SYNC',version:1,created_at:new Date().toISOString(),updated_at:new Date().toISOString()});
   setPlotToLink(null);await load();
  } catch(error){Alert.alert('Plot link not saved',String(error?.message||error));}
 };
 const saveCycle=async()=>{
  if(!selectedFarmId)return Alert.alert('Select a farm','Choose a farm before adding a crop cycle.');
  if(!clean(crop))return Alert.alert('Crop required','Enter the crop being grown.');
  if(!isValidOptionalISODate(plantingDate))return Alert.alert('Check planting date','Use a real calendar date in YYYY-MM-DD format.');
  if(!isValidOptionalISODate(expectedHarvest))return Alert.alert('Check expected harvest','Use a real calendar date in YYYY-MM-DD format.');
  if(!isValidOptionalISODate(actualHarvest))return Alert.alert('Check actual harvest','Use a real calendar date in YYYY-MM-DD format.');
  if(cycleStatus==='HARVESTED'&&!actualHarvest.trim())return Alert.alert('Harvest date required','Record the actual harvest date when marking a crop cycle as harvested.');
  try {
   await db.query('crop_cycles').insert({cycle_id:makeId('cycle'),farm_id:selectedFarmId,plot_id:cyclePlotId||null,crop_name:clean(crop),variety:clean(variety)||null,season_label:clean(season)||null,planting_date:clean(plantingDate)||null,expected_harvest_date:clean(expectedHarvest)||null,actual_harvest_date:clean(actualHarvest)||null,status:cycleStatus,source:'FIELD_TEAM_RECORDED',notes:clean(cycleNotes)||null,record_state:'LOCAL_ONLY',version:1,created_at:new Date().toISOString(),updated_at:new Date().toISOString()});
   setCrop('');setVariety('');setSeason('');setPlantingDate('');setExpectedHarvest('');setActualHarvest('');setCycleNotes('');setCyclePlotId(null);await load();Alert.alert('Crop cycle saved','The record is stored on this device and queued for synchronization. Server confirmation is still pending.');
  } catch(error){Alert.alert('Crop cycle not saved',String(error?.message||error));}
 };
 const saveProduction=async()=>{
  if(!selectedFarmId)return Alert.alert('Select a farm','Choose a farm before recording production.');
  if(!clean(product)||!clean(quantity)||!Number.isFinite(Number(quantity))||Number(quantity)<0)return Alert.alert('Check production values','Enter a product and a non-negative quantity.');
  if(!isValidOptionalISODate(periodStart))return Alert.alert('Check period start','Use a real calendar date in YYYY-MM-DD format.');
  if(!isValidOptionalISODate(periodEnd))return Alert.alert('Check period end','Use a real calendar date in YYYY-MM-DD format.');
  if(!isValidOptionalISODatePeriod(periodStart,periodEnd))return Alert.alert('Check production period','Ensure the end date is not before the start date.');
  try {
   const cycle=selectedCycles.find(x=>x.cycle_id===productionCycleId)||null;
   await db.query('production_records').insert({production_id:makeId('production'),cycle_id:cycle?.cycle_id||null,farm_id:selectedFarmId,plot_id:cycle?.plot_id||null,record_type:recordType,product_name:clean(product),quantity:Number(quantity),unit,period_start:clean(periodStart)||null,period_end:clean(periodEnd)||null,quality_grade:clean(quality)||null,source:clean(productionSource)||null,evidence_reference:null,notes:clean(productionNotes)||null,recorded_at:new Date().toISOString(),record_state:'LOCAL_ONLY',version:1,created_at:new Date().toISOString(),updated_at:new Date().toISOString()});
   setProduct('');setQuantity('');setQuality('');setPeriodStart('');setPeriodEnd('');setProductionSource('');setProductionNotes('');await load();Alert.alert(recordType==='ACTUAL'?'Harvest record saved locally':'Production estimate saved locally','Estimate and actual production are stored as separate record types and queued for synchronization. Server confirmation is still pending.');
  } catch(error){Alert.alert('Production not saved',String(error?.message||error));}
 };

 if(loading&&!farms.length)return <SafeAreaView style={s.center}><ActivityIndicator color="#287447"/><Text style={s.muted}>Loading farm workspace…</Text></SafeAreaView>;
 return <SafeAreaView testID="screen-farm-workspace" style={s.screen}><ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
  <Text style={s.eyebrow}>AGRICULTURAL OPERATIONS · FARM DOMAIN</Text><Text style={s.title}>Farm workspace</Text>
  <Text style={s.intro}>A farm is a managed operating unit. Its plots, farmer relationships, crop cycles and production records are separate linked records. A reported relationship does not establish land title.</Text>
  {farmerId&&<View style={s.context}><Text style={s.contextLabel}>Farmer context</Text><Text style={s.contextName}>{farmerName||'Farmer'}</Text><Text style={s.contextRef}>{farmerId}</Text></View>}
  {farms.length>0&&<><Text style={s.section}>Farm records</Text><View style={s.farmList}>{farms.map(f=><TouchableOpacity key={f.farm_id} onPress={()=>{setSelectedFarmId(f.farm_id);setTab('Overview');}} style={[s.farmOption,selectedFarmId===f.farm_id&&s.farmOptionActive]}><Text style={[s.farmOptionName,selectedFarmId===f.farm_id&&s.farmOptionNameActive]}>{f.farm_name||f.local_reference||'Unnamed farm'}</Text><Text style={[s.farmOptionMeta,selectedFarmId===f.farm_id&&s.farmOptionNameActive]}>{f.locality||'Locality not recorded'} · {recordStateLabel(f.record_state)}</Text></TouchableOpacity>)}</View></>}
  <View style={s.tabs}>{['Overview','Plots','Crop cycles','Production'].map(x=><TouchableOpacity key={x} testID={`farm-workspace-tab-${x.toLowerCase().replace(/ /g,'-')}`} onPress={()=>setTab(x)} style={[s.tab,tab===x&&s.tabActive]}><Text style={[s.tabText,tab===x&&s.tabTextActive]}>{x}</Text></TouchableOpacity>)}</View>
  <View style={s.farmActions}><TouchableOpacity testID="farm-workspace-add-farm" style={[s.secondary,s.farmAction]} onPress={()=>setTab('Add farm')}><Text style={s.secondaryText}>Add farm</Text></TouchableOpacity><TouchableOpacity testID="farm-workspace-link-existing" style={[s.secondary,s.farmAction]} onPress={()=>setTab('Link existing')}><Text style={s.secondaryText}>Link existing</Text></TouchableOpacity></View>
  {tab==='Overview'&&<View>
   {selectedFarm?<><View style={s.panel}><Text style={s.panelTitle}>{selectedFarm.farm_name||selectedFarm.local_reference||'Farm record'}</Text>
    <View style={s.row}><Text style={s.rowLabel}>Local reference</Text><Text style={s.rowValue}>{selectedFarm.local_reference||'Not recorded'}</Text></View>
    <View style={s.row}><Text style={s.rowLabel}>Locality / administrative area</Text><Text style={s.rowValue}>{[selectedFarm.locality,selectedFarm.administrative_area].filter(Boolean).join(' · ')||'Not recorded'}</Text></View>
    <View style={s.row}><Text style={s.rowLabel}>Approximate area</Text><Text style={s.rowValue}>{selectedFarm.approximate_area_ha?selectedFarm.approximate_area_ha+' ha':'Not recorded'}{selectedFarm.area_source?' · '+selectedFarm.area_source:''}</Text></View>
    <View style={s.row}><Text style={s.rowLabel}>Location coordinates</Text><Text style={s.rowValue}>{selectedFarm.latitude!=null&&selectedFarm.longitude!=null?selectedFarm.latitude+', '+selectedFarm.longitude:'Not recorded'}</Text></View>
    <View style={s.row}><Text style={s.rowLabel}>Farmer relationship</Text><Text style={s.rowValue}>{RELATIONSHIPS.find(x=>x.value===selectedRelationship?.relationship_type)?.label||'Not linked'}</Text></View>
    <View style={s.row}><Text style={s.rowLabel}>Record state</Text><Text style={s.localOnly}>{recordStateLabel(selectedFarm?.record_state)}</Text></View>
    <Text style={s.notes}>{selectedFarm.notes||'No additional farm notes.'}</Text>
    <TouchableOpacity style={s.secondary} onPress={startEditFarm}><Text style={s.secondaryText}>Edit farm details</Text></TouchableOpacity>
   </View>
   <View style={s.panel}><Text style={s.panelTitle}>Farmer relationship history</Text>{farmerRelationshipsForFarm.length?farmerRelationshipsForFarm.map(r=><View key={r.relationship_id} style={s.record}><View style={{flex:1}}><Text style={s.recordTitle}>{RELATIONSHIPS.find(x=>x.value===r.relationship_type)?.label||r.relationship_type}</Text><Text style={s.muted}>{r.valid_from||'Start not recorded'} – {r.valid_to||'Current'}</Text><Text style={s.muted}>{r.source||'Source not recorded'}{r.notes?' · '+r.notes:''}</Text></View>{r.valid_to==null&&<TouchableOpacity style={s.endAction} onPress={()=>endFarmerRelationship(r)}><Text style={s.endActionText}>End</Text></TouchableOpacity>}</View>):<Text style={s.muted}>No farmer relationship is recorded for this farm in the current workspace.</Text>}</View>
   <View style={s.panel}><Text style={s.panelTitle}>Operational coverage</Text><Text style={s.coverage}>{linkedPlots.length} linked {linkedPlots.length===1?'plot':'plots'} · {selectedCycles.length} crop {selectedCycles.length===1?'cycle':'cycles'} · {selectedProduction.length} production {selectedProduction.length===1?'record':'records'}</Text></View></>:<Empty title="No farm selected" detail="Create a farm record below. A farmer can be associated with more than one farm, and a farm can have multiple plots."/>}
   <TouchableOpacity style={s.primary} onPress={()=>setTab('Add farm')}><Text style={s.primaryText}>Create a farm record</Text></TouchableOpacity>
  </View>}
  {tab==='Plots'&&<View><Text style={s.section}>Farm plots</Text>{!selectedFarm?<Empty title="Select or create a farm" detail="Choose a farm before linking plots."/>:<>
   {linkedPlots.length?linkedPlots.map(link=>{const p=plots.find(x=>x.plot_id===link.plot_id);return <View key={link.farm_plot_id} style={s.record}><TouchableOpacity style={{flex:1}} onPress={()=>navigation.navigate('PlotDetail',{farmerId,plotId:link.plot_id})}><Text style={s.recordTitle}>{p?.plot_name||p?.plot_code||'Linked plot'}</Text><Text style={s.muted}>{p?.area_hectares??'Area not recorded'} ha · {p?.geometry_type||'Geometry unavailable'}</Text></TouchableOpacity><TouchableOpacity style={s.endAction} onPress={()=>endFarmPlotLink(link)}><Text style={s.endActionText}>End link</Text></TouchableOpacity></View>}):<Empty title="No plots linked" detail="Link existing mapped plots. This does not move their farmer association or alter their boundaries."/>}
   {farmPlotHistory.length>0&&<View style={s.panel}><Text style={s.panelTitle}>Previous plot links</Text>{farmPlotHistory.map(link=>{const p=plots.find(x=>x.plot_id===link.plot_id);return <View key={link.farm_plot_id} style={s.record}><View style={{flex:1}}><Text style={s.recordTitle}>{p?.plot_name||p?.plot_code||'Historical plot link'}</Text><Text style={s.muted}>Ended {link.valid_to} · Started {link.valid_from||'date not recorded'}</Text><Text style={s.muted}>The plot boundary and farmer record remain unchanged.</Text></View><Text style={s.localOnly}>HISTORY</Text></View>})}</View>}
   <Text style={s.label}>Available plots belonging to this farmer</Text><ChoiceRow items={availablePlots.map(p=>({value:p.plot_id,label:p.plot_name||p.plot_code||p.plot_id}))} value={plotToLink} onChange={setPlotToLink}/>
   {availablePlots.length===0&&<Text style={s.muted}>No unlinked plots are currently available for this farmer.</Text>}
   <Text style={s.muted}>{plotToLink ? "Selected plot is ready to link." : "Select an available plot above to enable linking."}</Text><TouchableOpacity testID="farm-workspace-link-selected-plot" disabled={!selectedFarmId} style={[s.primary,!selectedFarmId&&s.primaryDisabled]} onPress={linkPlot}><Text style={s.primaryText}>Link selected plot to farm</Text></TouchableOpacity>
   <TouchableOpacity style={s.secondary} onPress={()=>navigation.navigate('MapView',{farmerId})}><Text style={s.secondaryText}>Map a new plot</Text></TouchableOpacity>
  </>}</View>}
  {tab==='Crop cycles'&&<View><Text style={s.section}>Crop cycles</Text>{selectedCycles.map(c=><View key={c.cycle_id} style={s.record}><View style={{flex:1}}><Text style={s.recordTitle}>{c.crop_name}{c.variety?' · '+c.variety:''}</Text><Text style={s.muted}>{c.season_label||'Season not recorded'} · {c.status}</Text><Text style={s.muted}>Planting: {c.planting_date||'Not recorded'} · Expected harvest: {c.expected_harvest_date||'Not recorded'}</Text></View><Text style={s.localOnly}>{recordStateLabel(c.record_state)}</Text></View>)}
   {!selectedFarm&&<Empty title="Select a farm" detail="A crop cycle belongs to a farm and may optionally be linked to a plot."/>}
   {selectedFarm&&<View style={s.formPanel}><Text style={s.panelTitle}>Add crop cycle</Text><Field label="Crop *" value={crop} onChange={setCrop} placeholder="Coffee, sunflower, maize…"/><Field label="Variety (optional)" value={variety} onChange={setVariety} placeholder="Variety or cultivar"/><Field label="Season / production year" value={season} onChange={setSeason} placeholder="e.g. 2026 main season"/><Text style={s.label}>Plot (optional)</Text><ChoiceRow items={[{value:null,label:'Farm-wide'},...linkedPlots.map(link=>{const p=plots.find(x=>x.plot_id===link.plot_id);return {value:link.plot_id,label:p?.plot_name||p?.plot_code||link.plot_id};})]} value={cyclePlotId} onChange={setCyclePlotId}/><Field label="Planting date · YYYY-MM-DD" value={plantingDate} onChange={setPlantingDate} placeholder="2026-06-01"/><Field label="Expected harvest · YYYY-MM-DD" value={expectedHarvest} onChange={setExpectedHarvest} placeholder="2026-12-01"/><Field label="Actual harvest · YYYY-MM-DD" value={actualHarvest} onChange={setActualHarvest} placeholder="Only when harvested"/><Text style={s.label}>Cycle status</Text><ChoiceRow items={CYCLE_STATES} value={cycleStatus} onChange={setCycleStatus}/><Field label="Notes / source" value={cycleNotes} onChange={setCycleNotes} placeholder="Field observation, farmer report…" multiline/><TouchableOpacity style={s.primary} onPress={saveCycle}><Text style={s.primaryText}>Save crop cycle locally</Text></TouchableOpacity></View>}
  </View>}
  {tab==='Production'&&<View><Text style={s.section}>Production records</Text>{selectedProduction.map(p=><View key={p.production_id} style={s.record}><View style={{flex:1}}><Text style={s.recordTitle}>{p.product_name} · {p.quantity} {p.unit}</Text><Text style={s.muted}>{p.record_type} · {p.period_start||'Period not recorded'} – {p.period_end||'not recorded'}</Text><Text style={s.muted}>{p.quality_grade||'Quality not recorded'} · {p.source||'Source not recorded'}</Text></View><Text style={s.localOnly}>{recordStateLabel(p.record_state)}</Text></View>)}
   {!selectedFarm&&<Empty title="Select a farm" detail="Production belongs to a farm and may be associated with a crop cycle."/>}
   {selectedFarm&&<View style={s.formPanel}><Text style={s.panelTitle}>Record production</Text><Text style={s.label}>Record type</Text><ChoiceRow items={[{value:'ESTIMATE',label:'Estimate'},{value:'ACTUAL',label:'Actual harvest'}]} value={recordType} onChange={setRecordType}/><Field label="Product *" value={product} onChange={setProduct} placeholder="Coffee cherry, sunflower seed…"/><Field label="Quantity *" value={quantity} onChange={setQuantity} placeholder="0" keyboardType="decimal-pad"/><Text style={s.label}>Unit</Text><ChoiceRow items={UNITS} value={unit} onChange={setUnit}/><Text style={s.label}>Crop cycle (optional)</Text><ChoiceRow items={[{value:null,label:'Not linked'},...selectedCycles.map(c=>({value:c.cycle_id,label:c.crop_name+' · '+(c.season_label||c.status)}))]} value={productionCycleId} onChange={setProductionCycleId}/><Field label="Period start · YYYY-MM-DD" value={periodStart} onChange={setPeriodStart} placeholder="2026-10-01"/><Field label="Period end · YYYY-MM-DD" value={periodEnd} onChange={setPeriodEnd} placeholder="2026-12-01"/><Field label="Quality / grade (optional)" value={quality} onChange={setQuality} placeholder="Grade or quality specification"/><Field label="Source (optional)" value={productionSource} onChange={setProductionSource} placeholder="Farmer report, weighing slip, field estimate…"/><Field label="Notes (optional)" value={productionNotes} onChange={setProductionNotes} placeholder="Method, uncertainty, context…" multiline/><TouchableOpacity style={s.primary} onPress={saveProduction}><Text style={s.primaryText}>Save {recordType.toLowerCase()} locally</Text></TouchableOpacity></View>}
  </View>}
  {tab==='Link existing'&&<View><Text style={s.section}>Link an existing farm</Text><Text style={s.muted}>Use this when a farm already exists in the active project and another farmer is associated with it. A farm can have multiple farmer relationships; each relationship is recorded independently.</Text><View style={s.formPanel}><Text style={s.panelTitle}>Choose farm</Text><ChoiceRow items={farms.map(f=>({value:f.farm_id,label:f.farm_name||f.local_reference||f.farm_id}))} value={existingFarmToLink} onChange={setExistingFarmToLink}/><Text style={s.label}>Relationship type</Text><ChoiceRow items={RELATIONSHIPS} value={relationship} onChange={setRelationship}/><Field label="Effective from" value={relationshipFrom} onChange={setRelationshipFrom} placeholder="YYYY-MM-DD"/><Field label="Effective to" value={relationshipTo} onChange={setRelationshipTo} placeholder="Leave blank if current"/><Field label="Relationship source" value={relationshipSource} onChange={setRelationshipSource} placeholder="Farmer statement, field observation…"/><Field label="Notes" value={relationshipNotes} onChange={setRelationshipNotes} placeholder="Context; no legal title inference" multiline/><TouchableOpacity style={s.primary} onPress={linkExistingFarm}><Text style={s.primaryText}>Link farmer to existing farm</Text></TouchableOpacity></View></View>}
  {tab==='Edit farm'&&selectedFarm&&<View><Text style={s.section}>Edit farm details</Text><Text style={s.muted}>Update the farm record without changing farmer relationships, plot links or plot boundaries.</Text><View style={s.formPanel}><Field label="Farm name" value={farmName} onChange={setFarmName} placeholder="Name used by the farmer or field team"/><Field label="Local reference" value={localReference} onChange={setLocalReference} placeholder="Community or project reference"/><Field label="Locality / kebele" value={locality} onChange={setLocality} placeholder="Village, kebele or locality"/><Field label="Administrative area" value={adminArea} onChange={setAdminArea} placeholder="Woreda, zone or region"/><Field label="Country code" value={countryCode} onChange={setCountryCode} placeholder="ET"/><Field label="Approximate area (hectares)" value={area} onChange={setArea} placeholder="Optional" keyboardType="decimal-pad"/><Field label="Area source / method" value={areaSource} onChange={setAreaSource} placeholder="Farmer estimate, GPS, existing record…"/><Field label="Latitude (optional)" value={latitude} onChange={setLatitude} placeholder="Decimal degrees" keyboardType="decimal-pad"/><Field label="Longitude (optional)" value={longitude} onChange={setLongitude} placeholder="Decimal degrees" keyboardType="decimal-pad"/><Field label="Farm notes" value={farmNotes} onChange={setFarmNotes} placeholder="Context or limitations" multiline/><TouchableOpacity style={s.primary} onPress={saveFarmChanges}><Text style={s.primaryText}>Save farm changes</Text></TouchableOpacity><TouchableOpacity style={s.secondary} onPress={()=>setTab('Overview')}><Text style={s.secondaryText}>Cancel</Text></TouchableOpacity></View></View>}
  {tab==='Add farm'&&<View><Text style={s.section}>Create farm and relationship</Text><Text style={s.muted}>The farm and farmer relationship are saved in one local database transaction.</Text><View style={s.formPanel}><Text style={s.panelTitle}>Farm identity</Text><Field label="Farm name" value={farmName} onChange={setFarmName} placeholder="Name used by the farmer or field team"/><Field label="Local reference *" value={localReference} onChange={setLocalReference} placeholder="Community or project reference"/><Field label="Locality / kebele" value={locality} onChange={setLocality} placeholder="Village, kebele or locality"/><Field label="Administrative area" value={adminArea} onChange={setAdminArea} placeholder="Woreda, zone or region"/><Field label="Country code" value={countryCode} onChange={setCountryCode} placeholder="ET"/><Field label="Approximate area (hectares)" value={area} onChange={setArea} placeholder="Optional" keyboardType="decimal-pad"/><Field label="Area source / method" value={areaSource} onChange={setAreaSource} placeholder="Farmer estimate, GPS, existing record…"/><Field label="Latitude (optional)" value={latitude} onChange={setLatitude} placeholder="Decimal degrees" keyboardType="decimal-pad"/><Field label="Longitude (optional)" value={longitude} onChange={setLongitude} placeholder="Decimal degrees" keyboardType="decimal-pad"/><Field label="Farm notes" value={farmNotes} onChange={setFarmNotes} placeholder="Context or limitations" multiline/>
   <Text style={s.panelTitle}>Farmer relationship</Text><Text style={s.muted}>This is a reported operational relationship, not a title or legal verification.</Text><ChoiceRow items={RELATIONSHIPS} value={relationship} onChange={setRelationship}/><Field label="Relationship effective from" value={relationshipFrom} onChange={setRelationshipFrom} placeholder="YYYY-MM-DD"/><Field label="Relationship effective to" value={relationshipTo} onChange={setRelationshipTo} placeholder="YYYY-MM-DD"/><Field label="Relationship source" value={relationshipSource} onChange={setRelationshipSource} placeholder="Farmer statement, contract reference, agent observation…"/><Field label="Relationship notes" value={relationshipNotes} onChange={setRelationshipNotes} placeholder="Clarification; do not record unverified title claims" multiline/><TouchableOpacity testID="farm-workspace-save-farm" style={s.primary} onPress={saveFarm}><Text style={s.primaryText}>Save farm and relationship locally</Text></TouchableOpacity></View></View>}
  <View style={s.warning}><Text style={s.warningTitle}>Local-only domain records</Text><Text style={s.warningText}>Farm, farmer relationship, plot-link, crop-cycle and production records are saved locally and placed in the durable sync queue. Server synchronization still requires the matching D1 migration and Worker code to be deployed and verified. Until then, these records are not shared, server-backed or server-verified.</Text></View>
 </ScrollView></SafeAreaView>;
}
const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:'#f5f7f5'},content:{padding:17,paddingBottom:88},farmActions:{flexDirection:'row',gap:8},farmAction:{flex:1},center:{flex:1,alignItems:'center',justifyContent:'center',gap:10},eyebrow:{fontSize:10,fontWeight:'800',letterSpacing:1,color:'#287447'},title:{fontSize:25,fontWeight:'800',color:'#19392d',marginTop:5},intro:{fontSize:13,lineHeight:19,color:'#68766f',marginTop:7,marginBottom:14},context:{backgroundColor:'#e9f3ec',borderRadius:12,padding:13,marginBottom:12},contextLabel:{fontSize:10,color:'#52715f'},contextName:{fontSize:15,fontWeight:'800',color:'#19392d',marginTop:3},contextRef:{fontSize:10,color:'#68766f'},section:{fontSize:16,fontWeight:'800',color:'#19392d',marginTop:15,marginBottom:9},farmList:{gap:7},farmOption:{padding:12,borderRadius:10,borderWidth:1,borderColor:'#dfe7e0',backgroundColor:'#fff'},farmOptionActive:{borderColor:'#287447',backgroundColor:'#e9f3ec'},farmOptionName:{fontSize:13,fontWeight:'800',color:'#19392d'},farmOptionNameActive:{color:'#287447'},farmOptionMeta:{fontSize:11,color:'#68766f',marginTop:3},tabs:{flexDirection:'row',flexWrap:'wrap',gap:7,marginTop:17,marginBottom:10},tab:{paddingVertical:9,paddingHorizontal:12,borderRadius:18,backgroundColor:'#e9eeea'},tabActive:{backgroundColor:'#287447'},tabText:{fontSize:11,fontWeight:'700',color:'#52635a'},tabTextActive:{color:'#fff'},panel:{backgroundColor:'#fff',borderRadius:13,padding:14,marginTop:8},panelTitle:{fontSize:15,fontWeight:'800',color:'#19392d',marginBottom:7},row:{paddingVertical:9,borderBottomWidth:1,borderBottomColor:'#e4eae5'},rowLabel:{fontSize:10,color:'#68766f'},rowValue:{fontSize:13,color:'#19392d',fontWeight:'600',marginTop:3},notes:{fontSize:12,lineHeight:18,color:'#68766f',marginTop:10},coverage:{fontSize:12,color:'#287447',fontWeight:'700'},formPanel:{backgroundColor:'#fff',borderRadius:13,padding:14,marginTop:12},field:{marginTop:11},label:{fontSize:11,fontWeight:'700',color:'#34483a',marginBottom:5},input:{backgroundColor:'#f9fbf9',borderWidth:1,borderColor:'#dfe7e0',borderRadius:9,padding:11,fontSize:13,color:'#19392d'},multiline:{minHeight:72,textAlignVertical:'top'},choiceRow:{flexDirection:'row',flexWrap:'wrap',gap:7,marginTop:7,marginBottom:5},choice:{paddingVertical:9,paddingHorizontal:11,borderRadius:9,borderWidth:1,borderColor:'#dfe7e0',backgroundColor:'#fff'},choiceActive:{borderColor:'#287447',backgroundColor:'#e9f3ec'},choiceText:{fontSize:11,color:'#52635a'},choiceTextActive:{color:'#287447',fontWeight:'800'},primary:{backgroundColor:'#287447',padding:14,borderRadius:10,alignItems:'center',marginTop:15},primaryDisabled:{opacity:0.45},primaryText:{fontSize:12,fontWeight:'800',color:'#fff'},secondary:{padding:12,borderRadius:10,alignItems:'center',marginTop:8,backgroundColor:'#e9f3ec'},secondaryText:{fontSize:12,fontWeight:'800',color:'#287447'},record:{backgroundColor:'#fff',padding:13,borderRadius:10,marginTop:7,flexDirection:'row',alignItems:'center',gap:10},recordTitle:{fontSize:13,fontWeight:'800',color:'#19392d'},muted:{fontSize:11,lineHeight:16,color:'#68766f',marginTop:3},localOnly:{fontSize:9,fontWeight:'800',color:'#8a5b0b'},endAction:{paddingVertical:7,paddingHorizontal:10,borderRadius:8,backgroundColor:'#fff1e8'},endActionText:{fontSize:10,fontWeight:'800',color:'#9b4b20'},empty:{padding:16,borderRadius:11,backgroundColor:'#fff',marginTop:8},emptyTitle:{fontSize:13,fontWeight:'800',color:'#19392d',marginBottom:4},warning:{padding:13,borderRadius:11,backgroundColor:'#fff4d9',marginTop:18},warningTitle:{fontSize:12,fontWeight:'800',color:'#8a5b0b'},warningText:{fontSize:11,lineHeight:16,color:'#8a5b0b',marginTop:4}
});
