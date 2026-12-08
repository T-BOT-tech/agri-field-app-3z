import React,{useEffect,useMemo,useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {db} from '../core/database';
import HomeDashboard from '../features/home/HomeDashboard';
import WorkScreen from '../features/work/WorkScreen';
import FarmerList from '../features/farmers/FarmerList';
import MapView from '../features/mapping/MapView';
import ProfileScreen from '../features/profile/ProfileScreen';
import {colors,radius,space,type} from '../theme/tokens';
const TABS=[{key:'Home',label:'Home',icon:'⌂'},{key:'Work',label:'Work',icon:'▣'},{key:'Farmers',label:'Farmers',icon:'♧'},{key:'Map',label:'Map',icon:'⌖'},{key:'Profile',label:'Profile',icon:'◉'}];
export default function WorkspaceScreen({navigation,demoMode=false,onLogout,onSwitchProject,projectLabel='Current project'}){
 const [activeTab,setActiveTab]=useState('Home'); const [pendingCount,setPendingCount]=useState(0); const [failedCount,setFailedCount]=useState(0); const [syncStatusKnown,setSyncStatusKnown]=useState(false);
 useEffect(()=>{let active=true;const refresh=async()=>{try{const [p,f]=await Promise.all([db.query('sync_queue').find({status:'PENDING'}),db.query('sync_queue').find({status:'FAILED'})]);if(active){setPendingCount(p.length);setFailedCount(f.length);setSyncStatusKnown(true);}}catch{if(active){setSyncStatusKnown(false);}}};void refresh();const unsub=navigation.addListener?.('focus',refresh);return()=>{active=false;unsub?.();};},[navigation]);
 const statusLabel=!syncStatusKnown?'Sync status unavailable':failedCount?'Sync needs attention':pendingCount?'Waiting to sync':'No pending changes';
 const screen=useMemo(()=>{
  if(activeTab==='Home')return <HomeDashboard navigation={navigation} demoMode={demoMode} onNavigateTab={setActiveTab} statusLabel={statusLabel} pendingCount={pendingCount} failedCount={failedCount}/>;
  if(activeTab==='Work')return <WorkScreen navigation={navigation}/>;
  if(activeTab==='Farmers')return <FarmerList navigation={navigation} demoMode={demoMode}/>;
  if(activeTab==='Map')return <MapView route={{params:{}}}/>;
  return <ProfileScreen demoMode={demoMode} projectLabel={projectLabel} pendingCount={pendingCount} failedCount={failedCount} onLogout={onLogout} onSwitchProject={onSwitchProject}/>;
 },[activeTab,navigation,demoMode,statusLabel,pendingCount,failedCount,projectLabel,onLogout,onSwitchProject]);
 return <SafeAreaView style={styles.safe} edges={['top','bottom']}>
  <View style={styles.header}>
   <View style={styles.brandRow}><View style={styles.brandMark}><Text style={styles.brandMarkText}>A</Text></View><View style={styles.brandCopy}><Text style={styles.brandName}>AGRI FIELD</Text><Text style={styles.projectName} numberOfLines={1}>{projectLabel}</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Open work" onPress={()=>setActiveTab('Work')} style={styles.notification}><Text style={styles.notificationIcon}>♧</Text>{(pendingCount+failedCount)>0&&<View style={styles.notificationDot}/>}</Pressable></View>
   <View style={styles.statusRow}><View style={[styles.statusDot,failedCount?styles.dotWarning:pendingCount?styles.dotInfo:styles.dotGood]}/><Text style={styles.statusText}>{statusLabel}</Text><Text style={styles.separator}>·</Text><Text style={styles.statusMeta}>{demoMode?'Preview data':'Local workspace'}</Text><Pressable onPress={()=>setActiveTab('Profile')} style={styles.device}><Text style={styles.deviceText}>Device</Text></Pressable></View>
  </View>
  <View style={styles.content}>{screen}</View>
  <View style={styles.tabBar}>{TABS.map(tab=>{const selected=activeTab===tab.key;return <Pressable key={tab.key} accessibilityRole="tab" accessibilityState={{selected}} accessibilityLabel={tab.label} onPress={()=>setActiveTab(tab.key)} style={styles.tab}><View style={[styles.tabIconWrap,selected&&styles.tabIconWrapActive]}><Text style={[styles.tabIcon,selected&&styles.tabIconActive]}>{tab.icon}</Text></View><Text style={[styles.tabLabel,selected&&styles.tabLabelActive]}>{tab.label}</Text></Pressable>;})}</View>
 </SafeAreaView>;
}
const styles=StyleSheet.create({safe:{flex:1,backgroundColor:colors.canvas},header:{backgroundColor:colors.surface,paddingHorizontal:space.md,paddingTop:space.xs,paddingBottom:space.sm,borderBottomWidth:1,borderBottomColor:colors.border},brandRow:{minHeight:44,flexDirection:'row',alignItems:'center',gap:space.sm},brandMark:{width:34,height:34,borderRadius:11,backgroundColor:colors.brand,alignItems:'center',justifyContent:'center'},brandMarkText:{color:colors.white,fontSize:20,fontWeight:'900'},brandCopy:{flex:1,gap:1},brandName:{color:colors.ink,fontSize:type.small,fontWeight:'900',letterSpacing:1.25},projectName:{color:colors.inkMuted,fontSize:type.caption},notification:{width:42,height:42,borderRadius:14,alignItems:'center',justifyContent:'center',backgroundColor:colors.canvas},notificationIcon:{fontSize:19,color:colors.ink},notificationDot:{position:'absolute',top:8,right:8,width:8,height:8,borderRadius:4,backgroundColor:colors.danger,borderWidth:1,borderColor:colors.white},statusRow:{flexDirection:'row',alignItems:'center',gap:6,paddingTop:8},statusDot:{width:7,height:7,borderRadius:4},dotGood:{backgroundColor:colors.brand},dotInfo:{backgroundColor:colors.info},dotWarning:{backgroundColor:colors.warning},statusText:{color:colors.inkMuted,fontSize:type.caption,fontWeight:'700'},separator:{color:colors.inkSoft},statusMeta:{color:colors.inkSoft,fontSize:type.caption,flex:1},device:{paddingHorizontal:10,paddingVertical:5,borderRadius:radius.pill,backgroundColor:colors.surfaceMuted},deviceText:{color:colors.brandDark,fontSize:type.caption,fontWeight:'700'},content:{flex:1},tabBar:{flexDirection:'row',backgroundColor:colors.surface,borderTopWidth:1,borderTopColor:colors.border,paddingTop:7,paddingBottom:3,paddingHorizontal:4},tab:{flex:1,minHeight:54,alignItems:'center',justifyContent:'center',gap:2},tabIconWrap:{minWidth:42,height:28,borderRadius:14,alignItems:'center',justifyContent:'center'},tabIconWrapActive:{backgroundColor:colors.brandTint},tabIcon:{fontSize:20,color:colors.inkMuted,fontWeight:'600'},tabIconActive:{color:colors.brandDark},tabLabel:{color:colors.inkMuted,fontSize:10,fontWeight:'600'},tabLabelActive:{color:colors.brandDark,fontWeight:'900'}});
