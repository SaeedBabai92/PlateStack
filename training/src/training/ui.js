import {Pressable,Text,TextInput,View,StyleSheet} from 'react-native';
import {useTheme} from '../ThemeProvider';
import Svg,{Path} from 'react-native-svg';

export function useInk(){
 const {colors:c,dark}=useTheme();
 return {c,dark,accent:dark?'#C3B5FF':'#6144C7',tint:dark?'#342E50':'#EFECFF',soft:dark?'#22292D':'#F5F5FA',sub:dark?'#BDC8C9':'#63667B',line:dark?'#354044':'#E3E4EC',ink:dark?'#F3F4FC':'#222338'}
}
const glyphs={today:'M3 9v6m3-9v12m3-14v16m0-8h6m0-8v16m3-14v12m3-9v6',plans:'M4 5h16v16H4zM8 3v4m8-4v4M8 12h8m-8 4h5',bank:'M12 2a2 2 0 1 0 .1 0M3 8l6 1h6l6-1m-13 1 1 6-2 7m9-13-1 6 2 7M9 15h6',stats:'M3 3v17h18M7 15l4-5 3 2 6-7m-4.5 0H20v4.5',back:'M15 5l-7 7 7 7',check:'M4 12l5 5L20 6',right:'M9 6l6 6-6 6',plus:'M4 12h16M12 4v16',swap:'M3 7h17l-4-4M21 17H4l4 4',close:'M5 5l14 14m0-14L5 19',edit:'M15 5l4 4M4 20l5-1L21 7a2 2 0 0 0 0-3l-1-1a2 2 0 0 0-3 0L5 15z',clock:'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 1 1 18 0'};
glyphs.import='M6 3H14L19 8V21H5V3H6 M14 3V8H19 M12 11V18 M9 15L12 18L15 15';
export function Icon({id,color,size=21}){return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" accessible={false}><Path d={glyphs[id]} transform={id==='today'?'rotate(-40 12 12)':undefined}/></Svg>}
export function Button({title,onPress,mode='solid',style,icon,label,disabled}){
 const {accent,tint,dark,c}=useInk();
 const colors={solid:['#6549CF','white'],hero:['#D3C9FF','#231948'],plain:['transparent',accent],warn:['transparent',c.danger],soft:[tint,accent],good:['#137954','white']};
 const [bg,ink]=colors[mode];
 return <Pressable accessibilityRole="button" accessibilityLabel={label||title} disabled={disabled} onPress={onPress}
  style={({pressed})=>[s.button,{backgroundColor:bg,opacity:disabled?.4:pressed?.72:1},mode==='plain'&&{paddingHorizontal:6},style]}>
   {!!icon&&<Icon id={icon} color={ink} size={19}/>}
   {!!title&&<Text style={{fontWeight:'700',fontSize:15,color:ink,flexShrink:1,textAlign:'center'}}>{title}</Text>}
 </Pressable>
}
export function Box({children,style}){const {c,line}=useInk();return <View style={[s.box,{backgroundColor:c.surface,borderColor:line},style]}>{children}</View>}
export function T({children,style,kind='body',...props}){
 const {ink,sub,accent}=useInk();
 return <Text {...props} style={[{color:ink,fontSize:16},s[kind],(kind==='small'||kind==='note')&&{color:sub},kind==='kicker'&&{color:accent},style]}>{children}</Text>
}
export function Field({style,...props}){
 const {ink,line,soft,sub}=useInk();
 return <TextInput placeholderTextColor={sub} style={[s.field,{color:ink,backgroundColor:soft,borderColor:line},style]} {...props}/>
}
export const s=StyleSheet.create({
 box:{padding:15,gap:12,borderRadius:20,borderWidth:1},
 button:{borderRadius:13,minHeight:46,alignItems:'center',justifyContent:'center',flexDirection:'row',paddingVertical:8,paddingHorizontal:14,gap:6},
 field:{minHeight:48,paddingHorizontal:12,paddingVertical:8,borderRadius:11,fontSize:16,borderWidth:1},
 stack:{gap:14},row:{flexDirection:'row',alignItems:'center',gap:9},between:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
 wrap:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:7},grow:{flex:1,minWidth:0},
 title:{fontSize:28,fontWeight:'800',letterSpacing:-.95},heading:{fontSize:20,fontWeight:'800',letterSpacing:-.48},
 bold:{fontSize:16,fontWeight:'700'},small:{fontSize:13,lineHeight:18},note:{fontSize:15,lineHeight:21},kicker:{fontSize:12,letterSpacing:1.05,fontWeight:'800',textTransform:'uppercase'},
})
