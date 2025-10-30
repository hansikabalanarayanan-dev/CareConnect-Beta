import React from 'react'
import { Modal as RNModal, View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import themeFile from '../theme'

export default function Modal({ title, children, onClose }: { title?: string; children?: React.ReactNode; onClose: () => void }) {
    return (
        <RNModal transparent animationType="fade" visible={true}>
            <View style={styles.backdrop}>
                <View style={styles.sheet}>
                    <View style={styles.header}>
                        <Text style={styles.title}>{title}</Text>
                        <TouchableOpacity onPress={onClose}><Text>✕</Text></TouchableOpacity>
                    </View>
                    <View>{children}</View>
                </View>
            </View>
        </RNModal>
    )
}

const styles = StyleSheet.create({
    // rgba(0,0,0,0.4) -> alpha 0.4*255 = 102 -> 0x66 (AARRGGBB)
    backdrop: { flex: 1, backgroundColor: '#66000000', justifyContent: 'center', alignItems: 'center' },
    sheet: { backgroundColor: themeFile.colors.white, borderRadius: 8, padding: 16, width: '90%', maxWidth: 420 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
    title: { fontWeight: '600' }
})
