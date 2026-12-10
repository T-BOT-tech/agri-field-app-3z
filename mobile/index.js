import {registerRootComponent} from 'expo';
import * as Crypto from 'expo-crypto';
import {configureSha256Provider} from '@agri-field/shared';
configureSha256Provider((bytes)=>Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256,bytes));
import React,{useEffect,useRef,useState} from 'react';
import {Linking} from 'react-native';
import {NavigationContainer} from '@react-navigation/native';
import {createStackNavigator} from '@react-navigation/stack';
import {db} from './src/core/database';
import {OfflineSyncManager} from './src/core/sync-manager';
import {EdgeModelLoader} from './src/core/model-loader';
import {MarketplaceClient} from './src/features/marketplace/MarketplaceClient';
import {getAuthToken,getDeviceId,getProjectId,getUserId,setUserId,setProjectId} from './src/core/session';
import {getSession,listProjects,selectProject,logout} from './src/core/auth-client';
import {completeOidcLogin} from './src/core/oidc-client';
import {getOidcConfig} from './src/core/oidc-config';
import {processEvidenceQueue,recoverInterruptedEvidenceQueue} from './src/core/field-workflow';
import {seedDemoData} from './src/core/demo-data';
const DEMO_MODE_ENABLED=process.env.EXPO_PUBLIC_DEMO_MODE==='true';
import LoginScreen from './src/features/auth/LoginScreen';
import ProjectSelectionScreen from './src/features/auth/ProjectSelectionScreen';
import WorkspaceScreen from './src/app/WorkspaceScreen';
import HomeDashboard from './src/features/home/HomeDashboard';
import FarmerList from './src/features/farmers/FarmerList';
import MapView from './src/features/mapping/MapView';
import ProfileScreen from './src/features/profile/ProfileScreen';
import PlotWorkspace from './src/features/mapping/PlotWorkspace';
import PlotDetailScreen from './src/features/mapping/PlotDetailScreen';
import LocalQueueScreen from './src/features/sync/LocalQueueScreen';
import FarmerForm from './src/features/farmers/FarmerForm';
import FarmerProfileScreen from './src/features/farmers/FarmerProfileScreen';
import FarmWorkspaceScreen from './src/features/farms/FarmWorkspaceScreen';
import QRScanner from './src/features/farmers/QRScanner';
import SurveyFormScreen from './src/features/forms/SurveyFormScreen';
import SurveyList from './src/features/forms/SurveyList';
import EvidenceCaptureScreen from './src/features/evidence/EvidenceCaptureScreen';
import ConflictReviewScreen from './src/features/sync/ConflictReviewScreen';
const syncManager=new OfflineSyncManager(db,{getAuthToken,getProjectId,getDeviceId,processEvidenceQueue,onAuthRequired:()=>console.warn('[SyncManager] Authentication required; sync paused.'),onConflict:({conflictId})=>console.warn('[SyncManager] Conflict preserved:',conflictId)});
const modelLoader=new EdgeModelLoader(db);const marketplaceClient=new MarketplaceClient(db);const Stack=createStackNavigator();
function isOidcCallback(url){try{const expected=new URL(getOidcConfig().redirectUri);const actual=new URL(url);return expected.protocol===actual.protocol&&expected.host===actual.host&&expected.pathname===actual.pathname;}catch{return false;}}
function App(){
 const [authPhase,setAuthPhase]=useState('loading');const [projects,setProjects]=useState([]);const [authError,setAuthError]=useState(null);const [selectingProject,setSelectingProject]=useState(false);const [demoSession,setDemoSession]=useState(false);const callbackInProgress=useRef(false);
 useEffect(()=>{let mounted=true;async function handleIncomingUrl(url){if(!url||!isOidcCallback(url)||callbackInProgress.current)return;callbackInProgress.current=true;try{await db.clearScope();const result=await completeOidcLogin(url);if(!mounted)return;setProjects(result.projects||[]);setAuthError(null);if(result.activeProject){await db.setScope(result.user.id,result.activeProject.id);await recoverInterruptedEvidenceQueue(db);setAuthPhase('ready');}else setAuthPhase('selectProject');}catch(error){await logout();await db.clearScope();if(mounted){setAuthError(String(error?.message||error));setAuthPhase('signedOut');}}finally{callbackInProgress.current=false;}}
 const subscription=Linking.addEventListener('url',({url})=>{void handleIncomingUrl(url);});
 async function restoreSession(){try{const token=await getAuthToken();if(!token){await db.clearScope();if(mounted)setAuthPhase('signedOut');return;}const session=await getSession();if(!session?.user?.id)throw new Error('authenticated_user_id_missing');await setUserId(session.user.id);const authorizedProjects=await listProjects();if(!mounted)return;setProjects(authorizedProjects);const storedProjectId=await getProjectId();const activeProject=authorizedProjects.find(project=>String(project.id)===String(storedProjectId));if(activeProject){await db.setScope(session.user.id,activeProject.id);await recoverInterruptedEvidenceQueue(db);setAuthError(null);setAuthPhase('ready');}else{await db.clearScope();await setProjectId(null);setAuthPhase('selectProject');}}catch(error){await logout();await db.clearScope();if(mounted){setAuthError(String(error?.message||error));setAuthPhase('signedOut');}}}
 async function bootstrap(){try{const initialUrl=await Linking.getInitialURL();if(initialUrl&&isOidcCallback(initialUrl)){await handleIncomingUrl(initialUrl);return;}}catch(error){console.warn('[Auth] Unable to read initial URL:',error);}await restoreSession();}
 void bootstrap();return()=>{mounted=false;subscription.remove();syncManager.stopBackgroundSync();};},[]);
 useEffect(()=>{if(authPhase!=='ready'||demoSession){syncManager.stopBackgroundSync();return undefined;}syncManager.startBackgroundSync();void marketplaceClient.syncInstalledTemplates();return()=>syncManager.stopBackgroundSync();},[authPhase,demoSession]);
 async function handleStartDemo(){if(!DEMO_MODE_ENABLED)return;setAuthError(null);let step='stopping background sync';try{await syncManager.stopAndWait();step='clearing any previous sign-in';try{await logout();}catch(error){console.warn('[Demo] Sign-out cleanup failed; continuing with isolated local demo:',error);}step='opening the local demo database';await db.clearScope();await db.setScope('demo-user-local-only','demo-project-local-only');await db.initialize();step='preparing local sample data';await seedDemoData(db);setDemoSession(true);setProjects([{id:'demo-project-local-only',name:'Agri Field Demonstration',project_type:'DEMO'}]);setAuthPhase('ready');}catch(error){const message=String(error?.message||error);console.error(`[Demo] Failed while ${step}:`,error);setAuthError(`Demo could not start while ${step}: ${message}`);throw error;}}
 async function handleProjectSelection(projectId){setSelectingProject(true);setAuthError(null);try{const project=await selectProject(projectId);const userId=await getUserId();await db.setScope(userId,project.id);await recoverInterruptedEvidenceQueue(db);setAuthPhase('ready');}catch(error){await db.clearScope();setAuthError(String(error?.message||error));}finally{setSelectingProject(false);}}
 async function handleLogout(){await syncManager.stopAndWait();await logout();await db.clearScope();setDemoSession(false);setProjects([]);setAuthError(null);setAuthPhase('signedOut');}
 async function handleSwitchProject(){await syncManager.stopAndWait();try{await db.clearScope();await setProjectId(null);setProjects(await listProjects());setAuthError(null);setAuthPhase('selectProject');}catch(error){await logout();setAuthError(String(error?.message||error));setAuthPhase('signedOut');}}
 if(authPhase==='loading')return null;
 return <NavigationContainer><Stack.Navigator key={authPhase} initialRouteName={authPhase==='signedOut'?'Login':authPhase==='selectProject'?'ProjectSelection':'Workspace'} screenOptions={{headerBackTitleVisible:false}}>
 {authPhase==='signedOut'&&<Stack.Screen name="Login" options={{headerShown:false}}>{props=><LoginScreen {...props} initialError={authError} onLoginStart={()=>db.clearScope()} onDemoStart={DEMO_MODE_ENABLED?handleStartDemo:undefined}/>}</Stack.Screen>}
 {authPhase==='selectProject'&&<Stack.Screen name="ProjectSelection" options={{title:'Choose project'}}>{props=><ProjectSelectionScreen {...props} projects={projects} error={authError} loading={selectingProject} onSelectProject={handleProjectSelection} onLogout={handleLogout}/>}</Stack.Screen>}
 {authPhase==='ready'&&<>
 <Stack.Screen name="Workspace" options={{headerShown:false}}>{props=><WorkspaceScreen {...props} demoMode={demoSession} onLogout={handleLogout} onSwitchProject={demoSession?undefined:handleSwitchProject} projectLabel={demoSession?'Agri Field Demonstration':'Active project'}/>}</Stack.Screen>
 <Stack.Screen name="Home" options={{title:'Home'}}>{props=><HomeDashboard {...props} demoMode={demoSession}/>}</Stack.Screen>
 <Stack.Screen name="FarmerList" options={{title:'Farmers'}}>{props=><FarmerList {...props} demoMode={demoSession}/>}</Stack.Screen>
 <Stack.Screen name="MapView" component={MapView} options={{title:'Map'}}/>
 <Stack.Screen name="Settings" options={{title:'Profile'}}>{props=><ProfileScreen {...props} demoMode={demoSession} projectLabel={demoSession?'Agri Field Demonstration':'Active project'} onLogout={handleLogout} onSwitchProject={demoSession?undefined:handleSwitchProject}/>}</Stack.Screen>
 <Stack.Screen name="FarmerProfile" component={FarmerProfileScreen} options={{title:'Farmer profile'}}/>
 <Stack.Screen name="FarmWorkspace" component={FarmWorkspaceScreen} options={{title:'Farm workspace'}}/>
 <Stack.Screen name="FarmerForm" component={FarmerForm} options={{title:'Farmer details'}}/>
 <Stack.Screen name="QRScanner" component={QRScanner} options={{title:'Scan farmer QR'}}/>
 <Stack.Screen name="PlotWorkspace" component={PlotWorkspace} options={{title:'Farm and plot workspace'}}/>
 <Stack.Screen name="PlotDetail" component={PlotDetailScreen} options={{title:'Plot details'}}/>
 <Stack.Screen name="LocalQueue" component={LocalQueueScreen} options={{title:'Local work queue'}}/>
 <Stack.Screen name="FormRenderer" options={{title:'Field survey'}}>{props=><SurveyFormScreen {...props} demoMode={demoSession}/>}</Stack.Screen>
 <Stack.Screen name="SurveyList" component={SurveyList} options={{title:'Surveys'}}/>
 <Stack.Screen name="EvidenceCapture">{props=><EvidenceCaptureScreen {...props} demoMode={demoSession}/>}</Stack.Screen>
 <Stack.Screen name="SyncConflicts" component={ConflictReviewScreen} options={{title:'Sync conflicts'}}/>
 </>}
 </Stack.Navigator></NavigationContainer>;
}
registerRootComponent(App);
if(typeof ErrorUtils!=='undefined')ErrorUtils.setGlobalHandler((error,isFatal)=>console.error('[GLOBAL ERROR]',error,isFatal));
export {modelLoader};
