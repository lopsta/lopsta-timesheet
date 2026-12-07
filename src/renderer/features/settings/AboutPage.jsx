import React,{useState} from 'react';
import {Box,Typography,TextField,Button,Link,Alert} from '@mui/material';
import {call} from '../../ipc/client';
export default function AboutPage(){
 const [name,setName]=useState(''),[email,setEmail]=useState(''),[message,setMessage]=useState(''),[error,setError]=useState('');
 return <Box sx={{p:3,maxWidth:850,display:'flex',flexDirection:'column',gap:3}}>
 <Box><Typography variant="h3" gutterBottom>Rechtsanwalt Nils Kassebohm</Typography><Typography>Ich bin Rechtsanwalt und Fachanwalt für Strafrecht in Bonn. Als Strafverteidiger begleite ich Menschen in Strafverfahren und setze mich für ihre Rechte ein. Sorgfältige Aktenarbeit und eine verlässliche Organisation gehören zu meinem Berufsalltag.</Typography></Box>
 <Box><Typography variant="h3" gutterBottom>Software aus Begeisterung</Typography><Typography>Seit 45 Jahren entwickle ich mit Begeisterung Software. Mit selbst geschriebenen Programmen und Skripten möchte ich meine tägliche Arbeit erleichtern und verbessern. Unter dem Namen lopsta entstehen daraus Werkzeuge wie dieses Timesheet.</Typography></Box>
 <Box><Typography variant="h3" gutterBottom>Kontakt</Typography><Typography>Nils Kassebohm · Rechtsanwalt und Fachanwalt für Strafrecht<br/>Oxfordstr. 4 · 53111 Bonn<br/>Telefon: +49 (0)170 7900096<br/>E-Mail: kassebohm@lopst.de</Typography>
 <Box component="form" onSubmit={async e=>{e.preventDefault();try{setError('');await call('contact',{name,email,message});}catch(e){setError(e.message);}}} sx={{display:'flex',flexDirection:'column',gap:2,mt:2}}>
 <TextField label="Ihr Name" required value={name} onChange={e=>setName(e.target.value)} slotProps={{htmlInput:{maxLength:120}}}/>
 <TextField label="Ihre E-Mail-Adresse" type="email" required value={email} onChange={e=>setEmail(e.target.value)} slotProps={{htmlInput:{maxLength:254}}}/>
 <TextField label="Nachricht" multiline minRows={3} required value={message} onChange={e=>setMessage(e.target.value)} slotProps={{htmlInput:{maxLength:5000}}}/>
 <Typography variant="caption">Öffnet eine vorbereitete E-Mail in Ihrem Mailprogramm. Dort können Sie die Nachricht prüfen und versenden.</Typography>
 <Button type="submit" variant="contained" sx={{alignSelf:'flex-start'}}>E-Mail vorbereiten</Button>{error&&<Alert severity="error">{error}</Alert>}
 </Box></Box></Box>;
}
