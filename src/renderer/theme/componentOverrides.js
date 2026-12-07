import {createElement} from 'react';
import {Close,ErrorOutlined,WarningAmber,Info,Success,CheckboxEmpty,CheckboxChecked,CheckboxIndeterminate,ChevronDown,ArrowDownward,ChevronLeft,ChevronRight} from '../components/icons';
import {iconUrls} from '../components/icons/iconUrls';
import {colors as c} from './palette';import {layout as l} from './layoutTokens';
export const components={
MuiCheckbox:{defaultProps:{icon:createElement(CheckboxEmpty),checkedIcon:createElement(CheckboxChecked),indeterminateIcon:createElement(CheckboxIndeterminate)}},
MuiSelect:{defaultProps:{IconComponent:ChevronDown}},
MuiNativeSelect:{defaultProps:{IconComponent:ChevronDown}},
MuiTableSortLabel:{defaultProps:{IconComponent:ArrowDownward}},
MuiPaper:{defaultProps:{elevation:0},styleOverrides:{root:{backgroundImage:'none',border:'1px solid '+c.border.default,borderRadius:l.radius}}},
MuiCard:{defaultProps:{elevation:0},styleOverrides:{root:{border:'1px solid '+c.border.default}}},
MuiButton:{defaultProps:{size:'small',disableElevation:true},styleOverrides:{root:{minHeight:l.control,textTransform:'none'}}},
MuiIconButton:{styleOverrides:{root:{borderRadius:l.radius,'&:focus-visible':{outline:'2px solid '+c.brand.red,outlineOffset:2}}}},
MuiTextField:{defaultProps:{size:'small',variant:'outlined'}},MuiOutlinedInput:{styleOverrides:{root:{borderRadius:l.radius,backgroundColor:c.surface.panelRaised,fontSize:'.84rem'},input:{padding:'7px 10px'}}},
MuiInputLabel:{styleOverrides:{root:{fontSize:'.84rem','&.Mui-focused':{color:c.brand.red}}}},
MuiTableCell:{styleOverrides:{root:{padding:'5px 8px',borderColor:c.border.default,fontSize:'.78rem',height:l.row},head:{fontWeight:700,backgroundColor:c.surface.panel}}},MuiTableRow:{styleOverrides:{root:{'&.Mui-selected':{backgroundColor:c.brand.redSoft}}}},
MuiTabs:{defaultProps:{slots:{startScrollButtonIcon:ChevronLeft,endScrollButtonIcon:ChevronRight}},styleOverrides:{root:{minHeight:l.control},indicator:{height:2}}},MuiTab:{styleOverrides:{root:{minHeight:l.control,padding:'6px 16px',textTransform:'none'}}},
MuiListItemButton:{styleOverrides:{root:{minHeight:l.row,padding:'6px 8px','&.Mui-selected':{backgroundColor:c.brand.redSoft}}}},
MuiDialog:{styleOverrides:{paper:{borderRadius:l.radius}}},MuiDialogTitle:{styleOverrides:{root:{fontSize:'1.18rem',fontWeight:700,padding:'16px'}}},MuiDialogContent:{styleOverrides:{root:{padding:16}}},MuiDialogActions:{styleOverrides:{root:{padding:16,borderTop:'1px solid '+c.border.default}}},
MuiAlert:{defaultProps:{iconMapping:{error:createElement(ErrorOutlined,{fontSize:'inherit'}),warning:createElement(WarningAmber,{fontSize:'inherit'}),info:createElement(Info,{fontSize:'inherit'}),success:createElement(Success,{fontSize:'inherit'})},slots:{closeIcon:Close}},styleOverrides:{root:{border:'1px solid '+c.border.default,boxShadow:'none',padding:'2px 10px',fontSize:'.84rem'}}},
MuiTooltip:{styleOverrides:{tooltip:{fontSize:'.72rem',borderRadius:l.radius}}},
MuiCssBaseline:{styleOverrides:{'input::-webkit-calendar-picker-indicator':{backgroundImage:'url("'+iconUrls.calendar+'")',backgroundSize:'contain',backgroundPosition:'center',backgroundRepeat:'no-repeat'},'*':{boxSizing:'border-box'},'html,body,#root':{height:'100%',margin:0,overflow:'hidden'},'button,input,textarea,select':{fontFamily:'inherit'},':focus-visible':{outline:'2px solid '+c.brand.red,outlineOffset:2},'.mono':{fontFamily:'Cascadia Code, Roboto Mono, Consolas, monospace'},'::-webkit-scrollbar':{width:9,height:9},'::-webkit-scrollbar-thumb':{background:c.border.strong,border:'2px solid '+c.surface.panel,borderRadius:4}}}
};
