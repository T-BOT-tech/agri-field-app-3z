import React,{useCallback,useEffect,useMemo,useState} from 'react';
import {Pressable,ScrollView,StyleSheet,Text,TextInput,View,ActivityIndicator} from 'react-native';
import {colors,radius,space,type} from '../../theme/tokens';
import {createWorkAssignment,createWorkSubmission,getWorkCapabilities,listWorkTeamMembers,listLocalWorkAssignments,listLocalWorkRecords,listLocalWorkReferences,recordWorkActivity,refreshWorkAssignments,reviewWorkSubmission,syncWorkOutbox,listWorkSubmissions} from '../../core/work-operations-store';

const VIEWS=['My Work','In Progress','Submitted','Team & Review'];
const SUPERVISOR_STEPS=['Team workload and assignment coverage','Create, allocate and reassign field work','Monitor overdue work and operational exceptions','Review submissions and evidence','Accept or return with a reason','Track corrections and resubmissions with history'];
const DEMO=[
 {assignment_id:'AF-W-024',title:'Sunflower supplier farm verification',description:'Exporter field programme',priority:'HIGH',status:'ASSIGNED',due_at:null,related_farmer_id:null},
 {assignment_id:'AF-W-019',title:'Coffee plot follow-up visit',description:'Production support project',priority:'NORMAL',status:'IN_PROGRESS',due_at:null},
 {assignment_id:'AF-W-013',title:'Programme beneficiary field check',description:'Programme implementation team',priority:'NORMAL',status:'SUBMITTED',due_at:null},
];
const statusLabel={ASSIGNED:'Assigned',IN_PROGRESS:'In progress',SUBMITTED:'Awaiting review',ACCEPTED:'Accepted',RETURNED:'Returned',CANCELLED:'Cancelled'};
function Pill({children,tone='neutral'}){const palette=tone==='warning'?{c:colors.warning,b:colors.warningTint}:tone==='danger'?{c:colors.danger,b:colors.dangerTint}:tone==='brand'?{c:colors.brand,b:colors.brandTint}:{c:colors.inkMuted,b:colors.surfaceMuted};return <View style={[styles.pill,{backgroundColor:palette.b}]}><Text style={[styles.pillText,{color:palette.c}]}>{children}</Text></View>;}
function AssignmentCard({item,onPress}){return <Pressable onPress={onPress} accessibilityRole="button" style={styles.card}><View style={styles.cardTop}><Text style={styles.id}>{item.assignment_id}</Text><Pill tone={item.priority==='HIGH'||item.priority==='URGENT'?'warning':'neutral'}>{item.priority||'NORMAL'}</Pill></View><Text style={styles.cardTitle}>{item.title}</Text><Text style={styles.customer}>{item.description||'Field assignment'}</Text><View style={styles.cardBottom}><Text style={styles.progress}>{statusLabel[item.status]||item.status}</Text><Pill tone={item.status==='RETURNED'?'danger':item.status==='SUBMITTED'?'brand':'neutral'}>{statusLabel[item.status]||item.status}</Pill></View></Pressable>;}

function Detail({item,demoMode,onBack,canReviewSubmissions=false}){
 const [records,setRecords]=useState({activities:[],submissions:[],outbox:[]});
 const [references,setReferences]=useState({farmers:[],farms:[],plots:[],surveys:[],evidence:[]});
 const [linked,setLinked]=useState({farmerId:item.related_farmer_id||'',farmId:item.related_farm_id||'',plotId:item.related_plot_id||'',surveyId:'',evidenceIds:[]});
 const [serverSubmissions,setServerSubmissions]=useState([]);
 const [activityTitle,setActivityTitle]=useState('');
 const [activityNotes,setActivityNotes]=useState('');
 const [summary,setSummary]=useState('');
 const [returnReason,setReturnReason]=useState('');
 const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);
 const reload=useCallback(async()=>{
  if(demoMode)return;
  const local=await listLocalWorkRecords(item.assignment_id);
  setRecords(local);
  try{setReferences(await listLocalWorkReferences({farmerId:linked.farmerId||undefined}));}catch{}

  try{setServerSubmissions(await listWorkSubmissions(item.assignment_id));}catch{}
 },[demoMode,item.assignment_id,linked.farmerId]);
 useEffect(()=>{void reload();},[reload]);
 const addActivity=async()=>{
  if(!activityTitle.trim()||busy)return;
  setBusy(true);setMessage('');
  try{
   await recordWorkActivity(item.assignment_id,{activity_type:'OBSERVATION',title:activityTitle,notes:activityNotes,related_farmer_id:linked.farmerId||null,related_farm_id:linked.farmId||null,related_plot_id:linked.plotId||null,survey_id:linked.surveyId||null,evidence_ids:linked.evidenceIds});
   setActivityTitle('');setActivityNotes('');
   const result=await syncWorkOutbox();
   await reload();
   setMessage(result.some(x=>x.status==='SYNCED')?'Activity saved and synced.':'Activity saved on this device; it will sync when connected.');
  }catch(error){setMessage(error.message||'Could not save activity.');}
  finally{setBusy(false);}
 };
 const submit=async()=>{
  if(busy)return;
  setBusy(true);setMessage('');
  try{
   await createWorkSubmission(item.assignment_id,{summary});
   const result=await syncWorkOutbox();
   await reload();
   setMessage(result.some(x=>x.status==='SYNCED')?'Submission sent for supervisor review.':'Submission saved locally and queued for sync.');
  }catch(error){setMessage(error.message||'Could not create submission.');}
  finally{setBusy(false);}
 };
 const review=async(decision)=>{
  const submission=serverSubmissions.find(x=>x.status==='SUBMITTED');
  if(!submission||busy)return;
  setBusy(true);setMessage('');
  try{
   await reviewWorkSubmission(submission.submission_id,decision,returnReason);
   setMessage(decision==='ACCEPT'?'Submission accepted.':'Submission returned to the agent.');
   setReturnReason('');await reload();
  }catch(error){setMessage(error.message||'Review action could not be completed.');}
  finally{setBusy(false);}
 };
 const pending=records.outbox.filter(x=>x.status!=='SYNCED').length;
 return <ScrollView testID="screen-work-detail" contentContainerStyle={styles.detail} showsVerticalScrollIndicator={false}>
  <Pressable onPress={onBack} style={styles.back}><Text style={styles.backText}>‹  Back to Work</Text></Pressable>
  <Text style={styles.id}>{item.assignment_id} · ASSIGNMENT</Text><Text style={styles.detailTitle}>{item.title}</Text>
  <View style={styles.stats}><View style={styles.stat}><Text style={styles.statLabel}>STATUS</Text><Text style={styles.statValue}>{statusLabel[item.status]||item.status}</Text></View><View style={styles.stat}><Text style={styles.statLabel}>PRIORITY</Text><Text style={styles.statValue}>{item.priority||'NORMAL'}</Text></View></View>
  {demoMode?<View style={styles.notice}><Text style={styles.noticeTitle}>Preview data</Text><Text style={styles.noticeText}>Sample assignment. Changes are not persisted or sent to the server.</Text></View>:<>
   <Text style={styles.sectionTitle}>Assignment instructions</Text><Text style={styles.body}>{item.instructions||item.description||'Follow the assigned field activity and record observations with supporting evidence.'}</Text>
   <Text style={styles.sectionTitle}>Linked operational records</Text><View style={styles.linked}><Text style={styles.label}>FARMER</Text><Text style={styles.value}>{item.related_farmer_id||'Not linked'}</Text><Text style={styles.label}>FARM / PLOT</Text><Text style={styles.value}>{[item.related_farm_id,item.related_plot_id].filter(Boolean).join(' / ')||'Not linked'}</Text><Text style={styles.label}>ASSIGNED FORM</Text><Text style={styles.value}>{item.form_schema_id?item.form_schema_id+' · v'+item.form_schema_version:'No form pinned'}</Text></View>
   <Text style={styles.sectionTitle}>Activities and field observations</Text>
   {records.activities.map(a=><View key={a.activity_id} style={styles.activityRow}><Text style={styles.activityText}>{a.title}</Text><Pill tone={a.sync_status==='SYNCED'?'brand':a.sync_status==='BLOCKED'?'danger':'warning'}>{a.sync_status||'PENDING'}</Pill>{!!a.notes&&<Text style={styles.hint}>{a.notes}</Text>}</View>)}
   {['ASSIGNED','IN_PROGRESS','RETURNED'].includes(item.status)&&<View style={styles.editor}><Text style={styles.label}>NEW FIELD ACTIVITY</Text>
   <Text style={styles.label}>LINK FARMER</Text><ScrollView horizontal showsHorizontalScrollIndicator={false}>{references.farmers.map(x=><Pressable key={x.farmer_id} onPress={()=>setLinked(v=>({...v,farmerId:x.farmer_id,farmId:'',plotId:'',surveyId:''}))} style={[styles.secondary,{marginRight:6,backgroundColor:linked.farmerId===x.farmer_id?colors.brandTint:colors.surface}]}><Text style={styles.secondaryText}>{[x.first_name,x.last_name].filter(Boolean).join(' ')||x.farmer_id}</Text></Pressable>)}</ScrollView>
   <Text style={styles.label}>LINK FARM</Text><ScrollView horizontal showsHorizontalScrollIndicator={false}>{references.farms.map(x=><Pressable key={x.farm_id} onPress={()=>setLinked(v=>({...v,farmId:x.farm_id}))} style={[styles.secondary,{marginRight:6,backgroundColor:linked.farmId===x.farm_id?colors.brandTint:colors.surface}]}><Text style={styles.secondaryText}>{x.farm_name||x.local_reference||x.farm_id}</Text></Pressable>)}</ScrollView>
   <Text style={styles.label}>LINK PLOT</Text><ScrollView horizontal showsHorizontalScrollIndicator={false}>{references.plots.map(x=><Pressable key={x.plot_id} onPress={()=>setLinked(v=>({...v,plotId:x.plot_id,farmerId:v.farmerId||x.farmer_id}))} style={[styles.secondary,{marginRight:6,backgroundColor:linked.plotId===x.plot_id?colors.brandTint:colors.surface}]}><Text style={styles.secondaryText}>{x.plot_name||x.plot_code||x.plot_id}</Text></Pressable>)}</ScrollView>
   <Text style={styles.label}>LINK SURVEY</Text><ScrollView horizontal showsHorizontalScrollIndicator={false}>{references.surveys.map(x=><Pressable key={x.survey_id} onPress={()=>setLinked(v=>({...v,surveyId:x.survey_id,farmerId:v.farmerId||x.farmer_id,plotId:v.plotId||x.plot_id||''}))} style={[styles.secondary,{marginRight:6,backgroundColor:linked.surveyId===x.survey_id?colors.brandTint:colors.surface}]}><Text style={styles.secondaryText}>{x.survey_id}</Text></Pressable>)}</ScrollView>
   <Text style={styles.label}>UPLOADED EVIDENCE</Text><ScrollView horizontal showsHorizontalScrollIndicator={false}>{references.evidence.map(x=><Pressable key={x.evidence_id} onPress={()=>setLinked(v=>({...v,evidenceIds:v.evidenceIds.includes(x.evidence_id)?v.evidenceIds.filter(id=>id!==x.evidence_id):[...v.evidenceIds,x.evidence_id]}))} style={[styles.secondary,{marginRight:6,backgroundColor:linked.evidenceIds.includes(x.evidence_id)?colors.brandTint:colors.surface}]}><Text style={styles.secondaryText}>{x.evidence_type} · {x.evidence_id.slice(0,10)} {linked.evidenceIds.includes(x.evidence_id)?'✓':''}</Text></Pressable>)}</ScrollView>
   <TextInput value={activityTitle} onChangeText={setActivityTitle} placeholder="What did you do or observe?" placeholderTextColor={colors.inkSoft} style={styles.input}/><TextInput value={activityNotes} onChangeText={setActivityNotes} placeholder="Notes (optional)" placeholderTextColor={colors.inkSoft} multiline style={[styles.input,styles.multiline]}/><Pressable disabled={!activityTitle.trim()||busy} onPress={addActivity} style={[styles.primary,(!activityTitle.trim()||busy)&&styles.disabled]}><Text style={styles.primaryText}>Save activity offline</Text></Pressable></View>}
   <Text style={styles.sectionTitle}>Submission lifecycle</Text>
   {records.submissions.map(s=><View key={s.submission_id} style={styles.activityRow}><Text style={styles.activityText}>Submission · {s.submission_id}</Text><Pill>{s.sync_status}</Pill></View>)}
   {['IN_PROGRESS','RETURNED'].includes(item.status)&&records.activities.length>0&&<View style={styles.editor}><TextInput value={summary} onChangeText={setSummary} placeholder="Submission summary (optional)" placeholderTextColor={colors.inkSoft} multiline style={[styles.input,styles.multiline]}/><Pressable disabled={busy} onPress={submit} style={[styles.primary,busy&&styles.disabled]}><Text style={styles.primaryText}>Review and submit work</Text></Pressable></View>}
   {serverSubmissions.length>0&&<View style={styles.editor}><Text style={styles.sectionTitle}>Submission and review history</Text>{serverSubmissions.map(s=><View key={s.submission_id} style={styles.activityRow}><Text style={styles.activityText}>Submission · {s.submission_id}</Text><Pill tone={s.status==='ACCEPTED'?'brand':s.status==='RETURNED'?'danger':'warning'}>{s.status}</Pill>{(s.review_decisions||[]).map(d=><View key={d.decision_id} style={styles.linked}><Text style={styles.hint}>{d.decision} · {d.reviewer_id} · {d.decided_at}</Text>{!!d.reason&&<Text style={styles.hint}>Reason: {d.reason}</Text>}</View>)}</View>)}{serverSubmissions.some(s=>s.status==='SUBMITTED')&&canReviewSubmissions&&<><Text style={styles.sectionTitle}>Supervisor review</Text><TextInput value={returnReason} onChangeText={setReturnReason} placeholder="Reason required when returning" placeholderTextColor={colors.inkSoft} style={styles.input}/><View style={styles.actionRow}><Pressable disabled={busy} onPress={()=>review('ACCEPT')} style={styles.primary}><Text style={styles.primaryText}>Accept</Text></Pressable><Pressable disabled={busy||!returnReason.trim()} onPress={()=>review('RETURN')} style={styles.secondary}><Text style={styles.secondaryText}>Return with reason</Text></Pressable></View></>}</View>}
   <View style={styles.syncNote}><Text style={styles.hint}>{pending} Work {pending===1?'item':'items'} waiting for sync. Saved field activities remain on this device while offline.</Text></View>
   {!!message&&<Text style={styles.result}>{message}</Text>}
   {busy&&<ActivityIndicator color={colors.brand}/>}
  </>}
 </ScrollView>;
}

export default function WorkScreen({demoMode=false}){
 const [view,setView]=useState('My Work');
 const [assignments,setAssignments]=useState(demoMode?DEMO:[]);
 const [selected,setSelected]=useState(null);
 const [loading,setLoading]=useState(!demoMode);
 const [error,setError]=useState('');
 const [newAssignee,setNewAssignee]=useState('');
 const [teamMembers,setTeamMembers]=useState([]);
 const [capabilities,setCapabilities]=useState({role:null,canManageAssignments:false,canReviewSubmissions:false,canViewTeamAssignments:false});
 const [teamMembersLoading,setTeamMembersLoading]=useState(false);
 const [newTitle,setNewTitle]=useState('');
 const [newInstructions,setNewInstructions]=useState('');
 const load=useCallback(async()=>{
  if(demoMode){setAssignments(DEMO);setLoading(false);return;}
  setLoading(true);setError('');
  try{await syncWorkOutbox();await refreshWorkAssignments();}catch(e){setError(e.message||'Offline: showing saved assignments.');}
  try{setAssignments(await listLocalWorkAssignments());}catch(e){setError(e.message||'Work records are unavailable.');}
  setLoading(false);
 },[demoMode]);
 useEffect(()=>{void load();const timer=setInterval(()=>{void syncWorkOutbox().then(load).catch(()=>{});},30000);return()=>clearInterval(timer);},[load]);
 useEffect(()=>{
  if(demoMode)return;
  let active=true;
  getWorkCapabilities().then(value=>{if(active)setCapabilities(value);}).catch(e=>{if(active)setError(e.message||'Work permissions are unavailable.');});
  return()=>{active=false;};
 },[demoMode]);
 useEffect(()=>{
  if(demoMode||view!=='Team & Review'||!capabilities.canManageAssignments){setTeamMembers([]);setTeamMembersLoading(false);return;}
  let active=true;setTeamMembersLoading(true);
  listWorkTeamMembers().then(rows=>{if(active)setTeamMembers(rows);}).catch(e=>{if(active)setError(e.message||'Team member directory is unavailable.');}).finally(()=>{if(active)setTeamMembersLoading(false);});
  return()=>{active=false;};
 },[demoMode,view,capabilities.canManageAssignments]);
 const createAssignment=useCallback(async()=>{
  if(!newAssignee.trim()||!newTitle.trim())return;
  setError('');
  try{
   await createWorkAssignment({assigned_to:newAssignee,title:newTitle,instructions:newInstructions});
   setNewAssignee('');setNewTitle('');setNewInstructions('');
   await load();
  }catch(e){setError(e.message||'Could not create assignment. Check manager permissions and the assignee project membership.');}
 },[newAssignee,newTitle,newInstructions,load]);
 const items=useMemo(()=>{
  if(view==='In Progress')return assignments.filter(x=>x.status==='IN_PROGRESS');
  if(view==='Submitted')return assignments.filter(x=>['SUBMITTED','RETURNED'].includes(x.status));
  if(view==='Team & Review')return assignments;
  return assignments.filter(x=>['ASSIGNED','IN_PROGRESS','RETURNED'].includes(x.status));
 },[assignments,view]);
 if(selected)return <Detail item={selected} demoMode={demoMode} canReviewSubmissions={capabilities.canReviewSubmissions} onBack={()=>{setSelected(null);void load();}}/>;
 return <ScrollView testID="screen-work" style={styles.container} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
  <View style={styles.heading}><View style={{flex:1}}><Text style={styles.eyebrow}>FIELD EXECUTION</Text><Text style={styles.title}>Work</Text><Text style={styles.subtitle}>Assignments, activities, progress and submissions in one operational flow.</Text></View><View style={styles.workIcon}><Text style={styles.workIconText}>▣</Text></View></View>
  {demoMode&&<View style={styles.notice}><Text style={styles.noticeTitle}>Experience preview · sample assignments</Text><Text style={styles.noticeText}>Sample assignments illustrate the workflow. Sign in to manage live assignments, field activities and submissions.</Text></View>}
  {!!error&&<View style={styles.notice}><Text style={styles.noticeTitle}>Connection or sync notice</Text><Text style={styles.noticeText}>{error}</Text></View>}
  <View style={styles.tabs}>{VIEWS.map(x=><Pressable key={x} testID={`work-tab-${x.toLowerCase().replace(/ & /g,'-').replace(/ /g,'-')}`} onPress={()=>setView(x)} style={[styles.tab,view===x&&styles.tabActive]}><Text style={[styles.tabText,view===x&&styles.tabTextActive]}>{x}</Text></Pressable>)}</View>
  {!demoMode&&view==='Team & Review'&&capabilities.canManageAssignments&&<View style={styles.editor}><Text style={styles.sectionTitle}>Create team assignment</Text><Text style={styles.hint}>Choose an active field agent or team manager in this project. Access and assignment eligibility are verified by the Worker.</Text><Text style={styles.label}>ASSIGN TO</Text>{teamMembersLoading?<ActivityIndicator color={colors.brand}/>:teamMembers.length?<View style={{gap:6}}>{teamMembers.map(member=><Pressable key={member.user_id} accessibilityRole="button" accessibilityState={{selected:newAssignee===member.user_id}} onPress={()=>setNewAssignee(member.user_id)} style={[styles.secondary,{backgroundColor:newAssignee===member.user_id?colors.brandTint:colors.canvas,borderColor:newAssignee===member.user_id?colors.brand:colors.border}]}><Text style={styles.secondaryText}>{member.name} · {member.role==='FIELD_AGENT'?'Field agent':'Team manager'}</Text></Pressable>)}</View>:<Text style={styles.hint}>No active field agents or team managers are available in this project, or your account cannot manage assignments.</Text>}<TextInput value={newTitle} onChangeText={setNewTitle} placeholder="Assignment title" placeholderTextColor={colors.inkSoft} style={styles.input}/><TextInput value={newInstructions} onChangeText={setNewInstructions} placeholder="Instructions (optional)" placeholderTextColor={colors.inkSoft} multiline style={[styles.input,styles.multiline]}/><Pressable disabled={!newAssignee.trim()||!newTitle.trim()} onPress={createAssignment} style={[styles.primary,(!newAssignee.trim()||!newTitle.trim())&&styles.disabled]}><Text style={styles.primaryText}>Create assignment</Text></Pressable></View>}
  <View style={styles.listHeading}><View><Text style={styles.sectionTitle}>{view}</Text><Text style={styles.hint}>{items.length} {items.length===1?'assignment':'assignments'} available</Text></View><Pressable onPress={load} style={styles.refresh}><Text style={styles.refreshText}>Refresh</Text></Pressable></View>
  {loading?<ActivityIndicator color={colors.brand}/>:items.length?items.map(item=><AssignmentCard key={item.assignment_id} item={item} onPress={()=>setSelected(item)}/>):<View style={styles.empty}><Text style={styles.emptyTitle}>No assignments in this view</Text><Text style={styles.hint}>New assignments will appear here when the project assigns work to your account.</Text></View>}
  {view==='Team & Review'&&<View style={styles.supervisorPanel}><Text style={styles.footerTitle}>Supervisor workspace</Text><Text style={styles.supervisorIntro}>This workspace adapts to project permissions. Managers can allocate work; authorized reviewers can inspect team submissions and record review decisions.</Text>{(capabilities.canManageAssignments?SUPERVISOR_STEPS:['Review submissions and evidence','Accept or return with a reason','Track corrections and resubmissions with history']).map((step,index)=><View key={step} style={styles.supervisorStep}><View style={styles.stepNumber}><Text style={styles.stepNumberText}>{index+1}</Text></View><Text style={styles.stepText}>{step}</Text></View>)}</View>}
  <View style={styles.footer}><Text style={styles.footerTitle}>Work is more than a task list</Text><Text style={styles.footerText}>An assignment contains multiple activities. Activities create or update field records and evidence. A submission is a reviewable package, separate from sync status.</Text></View>
 </ScrollView>;
}
const styles=StyleSheet.create({
 container:{flex:1,backgroundColor:colors.canvas},content:{padding:space.md,paddingBottom:space.xxl,gap:space.md},detail:{padding:space.md,paddingBottom:space.xxxl,gap:space.md,backgroundColor:colors.canvas},heading:{flexDirection:'row',alignItems:'center',gap:space.sm,paddingTop:space.xs},eyebrow:{color:colors.brand,fontSize:type.caption,fontWeight:'900',letterSpacing:1.2},title:{color:colors.ink,fontSize:type.display,fontWeight:'900',marginTop:4},subtitle:{color:colors.inkMuted,fontSize:type.body,lineHeight:21,marginTop:5},workIcon:{width:52,height:52,borderRadius:18,backgroundColor:colors.brandTint,alignItems:'center',justifyContent:'center'},workIconText:{color:colors.brandDark,fontSize:25,fontWeight:'800'},notice:{padding:13,borderRadius:radius.md,backgroundColor:colors.infoTint,borderWidth:1,borderColor:'#D6E5F6',gap:4},noticeTitle:{color:colors.info,fontSize:type.small,fontWeight:'900'},noticeText:{color:'#48627F',fontSize:type.small,lineHeight:17},tabs:{flexDirection:'row',backgroundColor:'#E8EEE8',borderRadius:radius.md,padding:4,gap:2},tab:{flex:1,minHeight:39,alignItems:'center',justifyContent:'center',borderRadius:9,paddingHorizontal:2},tabActive:{backgroundColor:colors.surface},tabText:{color:colors.inkMuted,fontSize:9,fontWeight:'700',textAlign:'center'},tabTextActive:{color:colors.brandDark,fontWeight:'900'},listHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},sectionTitle:{color:colors.ink,fontSize:type.bodyLarge,fontWeight:'900',marginTop:3},hint:{color:colors.inkSoft,fontSize:type.small,marginTop:3,lineHeight:17},pill:{paddingHorizontal:9,paddingVertical:5,borderRadius:radius.pill,alignSelf:'flex-start'},pillText:{fontSize:9,fontWeight:'900'},card:{backgroundColor:colors.surface,borderRadius:radius.lg,borderWidth:1,borderColor:colors.border,padding:space.md,gap:8},cardTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},id:{color:colors.brand,fontSize:10,fontWeight:'900',letterSpacing:.7},cardTitle:{color:colors.ink,fontSize:type.bodyLarge,lineHeight:21,fontWeight:'900'},customer:{color:colors.inkMuted,fontSize:type.small},cardBottom:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},progress:{color:colors.inkMuted,fontSize:10,fontWeight:'700'},back:{minHeight:38,justifyContent:'center',alignSelf:'flex-start'},backText:{color:colors.brand,fontSize:type.body,fontWeight:'800'},detailTitle:{color:colors.ink,fontSize:23,fontWeight:'900',lineHeight:29,marginTop:6},stats:{flexDirection:'row',gap:7},stat:{flex:1,padding:11,backgroundColor:colors.surface,borderRadius:radius.md,borderWidth:1,borderColor:colors.border,gap:5},statLabel:{color:colors.inkSoft,fontSize:9,fontWeight:'900'},statValue:{color:colors.ink,fontSize:11,fontWeight:'800'},body:{color:colors.inkMuted,fontSize:type.body,lineHeight:21},linked:{backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border,borderRadius:radius.md,padding:space.md,gap:6},label:{color:colors.inkSoft,fontSize:9,fontWeight:'900',letterSpacing:.7,marginTop:3},value:{color:colors.ink,fontSize:type.small,fontWeight:'700',lineHeight:18},activityRow:{backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border,borderRadius:radius.md,padding:space.md,gap:7},activityText:{color:colors.ink,fontSize:type.small,fontWeight:'800'},editor:{backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border,borderRadius:radius.md,padding:space.md,gap:9},input:{minHeight:44,borderWidth:1,borderColor:colors.border,borderRadius:radius.md,paddingHorizontal:12,color:colors.ink,fontSize:type.small,backgroundColor:colors.canvas},multiline:{minHeight:76,textAlignVertical:'top',paddingTop:11},primary:{flex:1,minHeight:46,backgroundColor:colors.brand,borderRadius:radius.md,alignItems:'center',justifyContent:'center',padding:10},primaryText:{color:colors.white,fontSize:type.small,fontWeight:'900'},secondary:{flex:1,minHeight:46,borderWidth:1,borderColor:colors.brand,borderRadius:radius.md,alignItems:'center',justifyContent:'center',padding:10},secondaryText:{color:colors.brand,fontSize:type.small,fontWeight:'900'},actionRow:{flexDirection:'row',gap:8},disabled:{opacity:.5},syncNote:{padding:10,backgroundColor:colors.surfaceMuted,borderRadius:radius.md},result:{color:colors.info,backgroundColor:colors.infoTint,padding:11,borderRadius:radius.md,fontSize:type.small,lineHeight:17},empty:{padding:space.lg,backgroundColor:colors.surface,borderRadius:radius.lg,borderWidth:1,borderColor:colors.border,gap:5},emptyTitle:{color:colors.ink,fontWeight:'900',fontSize:type.body},refresh:{paddingHorizontal:12,paddingVertical:8,borderRadius:radius.pill,backgroundColor:colors.brandTint},refreshText:{color:colors.brandDark,fontSize:type.small,fontWeight:'900'},footer:{padding:space.md,borderRadius:radius.lg,backgroundColor:colors.surfaceMuted,gap:5},footerTitle:{color:colors.brandDark,fontSize:type.body,fontWeight:'900'},footerText:{color:colors.inkMuted,fontSize:type.small,lineHeight:18},supervisorPanel:{padding:space.md,borderRadius:radius.lg,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border,gap:9},supervisorIntro:{color:colors.inkMuted,fontSize:type.small,lineHeight:18},supervisorStep:{flexDirection:'row',alignItems:'center',gap:10,minHeight:32},stepNumber:{width:24,height:24,borderRadius:12,backgroundColor:colors.brandTint,alignItems:'center',justifyContent:'center'},stepNumberText:{color:colors.brandDark,fontSize:11,fontWeight:'900'},stepText:{color:colors.ink,fontSize:type.small,fontWeight:'600',flex:1}
});