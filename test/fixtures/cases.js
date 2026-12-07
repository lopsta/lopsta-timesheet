export const meta={NAME:'Nils',STUNDENSATZ:550,TAKTUNG:5};
export const entry={ID:'ts-test',DATUM:'2026-09-04',ANFANG:'2026-09-04T09:00',ENDE:'2026-09-04T09:12',DAUER:null,STUNDENSATZ:550,SATZ:1,BESCHREIBUNG:'Besprechung'};
export const cases=[
 ['empty-document',{META:meta,DATA:[]},[]],['canonical-entry',{META:meta,DATA:[entry]},[]],
 ...[['normalizable-clock',{ANFANG:'09:00'},'TIME_NORMALIZABLE'],['normalizable-german-timestamp',{ANFANG:'04.09.2026T09:00'},'TIME_NORMALIZABLE'],['normalizable-compact-timestamp',{ANFANG:'04092026T090000'},'TIME_NORMALIZABLE'],['invalid-date',{DATUM:'2026-02-30'},'DATE_INVALID'],['invalid-clock-24',{ANFANG:'24:00'},'TIME_INVALID'],['invalid-simple-equal-times',{ANFANG:'09:00',ENDE:'09:00'},'SIMPLE_END_NOT_AFTER_START'],['invalid-end-before-start',{ENDE:'2026-09-04T08:00'},'FULL_END_BEFORE_START'],['duration-only',{ANFANG:'',ENDE:'',DAUER:0.5},'DURATION_ONLY'],['duration-mismatch',{DAUER:3},'DURATION_MISMATCH'],['unknown-entry-field',{BETRAG:500},'ENTRY_FIELD_UNKNOWN']].map(([name,patch,code])=>[name,{META:meta,DATA:[{...entry,...patch}]},[code]]),
 ['null-entry',{META:meta,DATA:[null]},['ENTRY_TYPE_INVALID']],['primitive-document',23,['DOCUMENT_TYPE_INVALID']],['duplicate-id',{META:meta,DATA:[entry,entry]},['ID_DUPLICATE']]
];
