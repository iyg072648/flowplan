import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Modal,
} from 'react-native';
import {
  Search,
  Plus,
  Timer,
  LayoutGrid,
  Calendar as CalendarIcon,
  BarChart3,
  User as UserIcon,
  RefreshCw,
} from 'lucide-react';
import { THEME } from '../theme/tokens';

export interface CommandAction {
  id: string;
  label: string;
  description: string;
  shortcut?: string;
  keywords: string;
  icon: 'plus' | 'timer' | 'home' | 'calendar' | 'stats' | 'my' | 'reschedule';
  onExecute: () => void;
}

interface CommandPaletteModalProps {
  visible: boolean;
  actions: CommandAction[];
  onClose: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  visible,
  actions,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      a =>
        a.label.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.keywords.toLowerCase().includes(q)
    );
  }, [actions, query]);

  useEffect(() => {
    if (visible) {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [visible]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!visible || typeof window === 'undefined') return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(prev => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(prev =>
          filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === 'Enter' && filtered[selectedIndex]) {
        e.preventDefault();
        filtered[selectedIndex].onExecute();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [visible, filtered, selectedIndex, onClose]);

  const renderIcon = (icon: CommandAction['icon'], active: boolean) => {
    const color = active ? THEME.accent : THEME.inkSecondary;
    const props = { size: 16, color, strokeWidth: 1.9 };
    switch (icon) {
      case 'plus':
        return <Plus {...props} />;
      case 'timer':
        return <Timer {...props} />;
      case 'home':
        return <LayoutGrid {...props} />;
      case 'calendar':
        return <CalendarIcon {...props} />;
      case 'stats':
        return <BarChart3 {...props} />;
      case 'my':
        return <UserIcon {...props} />;
      case 'reschedule':
        return <RefreshCw {...props} />;
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose}>
        <TouchableOpacity style={styles.paletteCard} activeOpacity={1} onPress={() => {}}>
          <View style={styles.searchRow}>
            <Search size={17} color={THEME.inkMuted} strokeWidth={2} />
            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder="명령어 검색 (예: 타이머, 새 목표, 캘린더, 재조정)..."
              placeholderTextColor={THEME.inkSubtle}
              autoFocus
            />
            <View style={styles.escBadge}>
              <Text style={styles.escBadgeText}>ESC</Text>
            </View>
          </View>

          <View style={styles.listContainer}>
            {filtered.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>일치하는 명령이 없습니다.</Text>
              </View>
            ) : (
              filtered.map((item, idx) => {
                const isSelected = idx === selectedIndex;
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[styles.actionRow, isSelected && styles.actionRowActive]}
                    onPress={() => {
                      item.onExecute();
                      onClose();
                    }}
                    activeOpacity={0.75}
                  >
                    <View style={styles.iconWrap}>{renderIcon(item.icon, isSelected)}</View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.actionLabel, isSelected && styles.actionLabelActive]}>
                        {item.label}
                      </Text>
                      <Text style={styles.actionDesc}>{item.description}</Text>
                    </View>
                    {item.shortcut && (
                      <View style={styles.shortcutBadge}>
                        <Text style={styles.shortcutText}>{item.shortcut}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })
            )}
          </View>

          <View style={styles.footerBar}>
            <Text style={styles.footerHint}>↑↓ 이동 · Enter 실행 · Ctrl+K 열기/닫기</Text>
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(24, 24, 27, 0.42)',
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingTop: 96,
    paddingHorizontal: 20,
  },
  paletteCard: {
    width: '100%',
    maxWidth: 520,
    backgroundColor: THEME.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.14,
    shadowRadius: 30,
    elevation: 10,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    height: 52,
    borderBottomWidth: 1,
    borderColor: THEME.border,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: THEME.ink,
    height: '100%',
  },
  escBadge: {
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  escBadgeText: { fontSize: 10.5, fontWeight: '700', color: THEME.inkMuted },
  listContainer: { padding: 8, maxHeight: 360 },
  emptyBox: { paddingVertical: 28, alignItems: 'center' },
  emptyText: { fontSize: 13, color: THEME.inkMuted },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
  },
  actionRowActive: { backgroundColor: THEME.bg },
  iconWrap: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: { fontSize: 13.5, fontWeight: '600', color: THEME.ink },
  actionLabelActive: { color: THEME.accentText, fontWeight: '700' },
  actionDesc: { fontSize: 11.5, color: THEME.inkMuted, marginTop: 1 },
  shortcutBadge: {
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  shortcutText: { fontSize: 11, fontWeight: '600', color: THEME.inkSecondary },
  footerBar: {
    backgroundColor: THEME.bg,
    borderTopWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  footerHint: { fontSize: 11.5, color: THEME.inkMuted },
});
