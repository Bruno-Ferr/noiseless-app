import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import Collapsible from 'react-native-collapsible';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { palette } from '../theme/palette';

export default function Accordion({ title, icon, children, badge, dimmed, isOpen: initialOpen = false }: any) {
  const [collapsed, setCollapsed] = useState(!initialOpen);

  useEffect(() => {
    setCollapsed(!initialOpen);
  }, [initialOpen]);

  return (
    <View style={[styles.container, dimmed && styles.dimmed]}>
      <Pressable style={styles.header} onPress={() => setCollapsed(!collapsed)}>
        <View style={styles.headerLeft}>
          {icon}
          <Text style={styles.title}>{title.toUpperCase()}</Text>
        </View>
        <View style={styles.headerRight}>
          {badge && <View style={styles.badge}><Text style={styles.badgeText}>{badge}</Text></View>}
          {collapsed ? <ChevronDown size={16} color={palette.textMuted} /> : <ChevronUp size={16} color={palette.text} />}
        </View>
      </Pressable>
      
      <Collapsible collapsed={collapsed}>
        <View style={styles.content}>{children}</View>
      </Collapsible>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 10, backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  dimmed: { opacity: 0.5 },
  header: { flexDirection: 'row', justifyContent: 'space-between', padding: 16, alignItems: 'center' },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { color: palette.text, fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badge: { backgroundColor: 'rgba(31, 160, 255, 0.2)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  badgeText: { color: '#1fa0ff', fontSize: 10, fontWeight: 'bold' },
  content: { paddingHorizontal: 16, paddingBottom: 16 }
});