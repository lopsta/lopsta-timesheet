import React,{useState,useEffect} from 'react';
import {Box,Typography,Switch,FormControlLabel,Button} from '@mui/material';
import {LopstaPanel,LopstaToolbar,ErrorState} from '../../components/primitives';
export const licenseConditions=[
 'Ich habe die Lizenzbedingungen gelesen.',
 'Ich bin mir bewusst, dass es sich um experimentelle Software handelt, die schwerwiegende Fehler, Schwachstellen und Sicherheitslücken beinhalten kann.',
 'Ich bin mit den Lizenzbedingungen einverstanden.',
 'Ich werde die Software nach eigener Prüfung und auf eigenes Risiko verwenden.'
];
export function LicenseDetails({definition}){return <Box component="pre" tabIndex={0} aria-label="Vollständiger Lizenztext" sx={{m:0,p:2,overflow:'auto',whiteSpace:'pre-wrap',fontFamily:'inherit',fontSize:'.84rem',lineHeight:1.6,bgcolor:'background.paper',borderTop:1,borderColor:'divider',flex:1,minHeight:120}}>{definition.text}</Box>}
export function LicenseConsent({accepted,busy,onAccept,onRevoke,onQuit}) {
 const [checked,setChecked]=useState(()=>Array(4).fill(accepted));
 useEffect(()=>{if(accepted)setChecked(Array(4).fill(true));},[accepted]);
 const change=async(index,value)=>{
  const next=checked.map((v,i)=>i===index?value:v);setChecked(next);
  if(accepted&&!value){const result=await onRevoke();if(result?.error)setChecked(Array(4).fill(true));}
  else if(next.every(Boolean)){const result=await onAccept({conditions:next});if(!result||result.error)setChecked(next.map((v,i)=>i===index?false:v));}
 };
 return <Box sx={{p:2,borderTop:1,borderColor:'divider',display:'flex',flexDirection:'column',gap:.5}}>
 {licenseConditions.map((label,i)=><FormControlLabel key={label} sx={{alignItems:'flex-start',m:0}} control={<Switch checked={checked[i]} disabled={busy} onChange={e=>change(i,e.target.checked)} slotProps={{input:{role:'switch'}}}/>} label={label}/>)}
 {!accepted&&<Button variant="outlined" sx={{alignSelf:'flex-end',mt:1}} onClick={onQuit}>Programm jetzt verlassen</Button>}
 </Box>;
}
export default function LicensePage({license,error,busy,onAccept,onQuit}){
 return <Box sx={{height:'100%',p:3,bgcolor:'background.default',display:'flex'}}><LopstaPanel sx={{maxWidth:960,width:'100%',mx:'auto',bgcolor:'background.paper'}}><LopstaToolbar><Typography variant="h2">Lizenz für Lopsta Timesheet</Typography></LopstaToolbar><ErrorState error={error}/>{license.definition?<LicenseDetails definition={license.definition}/>:<Typography sx={{p:2}}>Lizenz wird geladen …</Typography>}<LicenseConsent accepted={false} busy={busy||!license.definition} onAccept={onAccept} onQuit={onQuit}/></LopstaPanel></Box>;
}
