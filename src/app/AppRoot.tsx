import React from "react";
import { View, Text, TouchableOpacity, StyleSheet, Alert, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  NavigationContainer,
  DefaultTheme as NavDefaultTheme,
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { MaterialIcons } from "@expo/vector-icons";
import { I18nextProvider, useTranslation } from "react-i18next";
import i18n from "./i18n";
import themeFile from "../theme";

import WelcomeScreen from "./screens/Welcome";
import SignUpScreen from "./screens/SignupPage";
import LandingScreen from "./screens/LandingScreen";
import ResourcesScreen from "./screens/Resources";
import AppointmentsScreen from "./screens/Appointments";
import SettingsScreen from "./screens/Settings";

type RootStackParamList = {
  Welcome: undefined;
  SignUp: undefined;
  AppTabs: undefined;
};

type SettingsScreenProps = {
  navigation: any;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator();
const AnyTab: any = Tab;
const AnyStack: any = Stack;
const navTheme = {
  ...NavDefaultTheme,
  colors: {
    ...NavDefaultTheme.colors,
    background: themeFile.colors.bg,
    card: themeFile.colors.bg,
    text: themeFile.colors.text,
  },
};

const handleSignOut = async (navigation: any) => {
  try {
    await AsyncStorage.removeItem("userToken");
    navigation.replace("Welcome");
  } catch (error) {
    console.error("Error signing out:", error);
  }
};

function SettingsScreenWrapper({ navigation }: SettingsScreenProps) {
  const { t } = useTranslation();

  return (
    <View style={{ flex: 1, backgroundColor: themeFile.colors.bg }}>
      <SettingsScreen navigation={navigation} />
    </View>
  );
}

// Bottom Bar
function AppTabs() {
  const { t, i18n } = useTranslation();

  return (
    <AnyTab.Navigator key={i18n.language}
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: themeFile.colors.primary,
          borderTopWidth: 0,
          height: Platform.OS === 'ios' ? 80 : 60, 
          paddingBottom: Platform.OS === 'ios' ? 18 : 6,
          borderTopLeftRadius: 15,
          borderTopRightRadius: 15,
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          elevation: 20,
          zIndex: 20,
        },
        tabBarActiveTintColor: themeFile.colors.white,
        tabBarInactiveTintColor: themeFile.colors.light,
        tabBarLabelStyle: { fontSize: 12, fontWeight: "600" },
      }}
    >
      <AnyTab.Screen
        name="Home"
        component={LandingScreen}
        options={{
          tabBarLabel: ({ color }: { color: string }) => (
            <Text style={{ color, fontSize: 12, fontWeight: '600' }}>{t("home")}</Text>
          ),
          tabBarIcon: ({ color, size }: { color: string; size: number }) => (
            <MaterialIcons name="home" size={size} color={color} />
          ),
        }}
      />
      <AnyTab.Screen
        name="Resources"
        component={ResourcesScreen}
        options={{
          tabBarLabel: t("resources") || "Resources",
          tabBarIcon: ({ color, size }: { color: string; size: number }) => (
            <MaterialIcons name="menu-book" size={size} color={color} />
          ),
        }}
      />
      <AnyTab.Screen
        name="Appointments"
        component={AppointmentsScreen}
        options={{
          tabBarLabel: ({ color }: { color: string }) => (
            <Text style={{ color, fontSize: 12, fontWeight: '600' }}>{t("appointments")}</Text>
          ),
          tabBarIcon: ({ color, size }: { color: string; size: number }) => (
            <MaterialIcons name="event" size={size} color={color} />
          ),
        }}
      />
      <AnyTab.Screen
        name="Settings"
        component={SettingsScreenWrapper}
        options={{
          tabBarLabel: t("settings") || "Settings",
          tabBarIcon: ({ color, size }: { color: string; size: number }) => (
            <MaterialIcons name="settings" size={size} color={color} />
          ),
        }}
      />
    </AnyTab.Navigator>
  );
}

// Root Stack
export default function AppRoot() {
  return (
    <I18nextProvider i18n={i18n}>
      <NavigationContainer theme={navTheme}>
        <AnyStack.Navigator screenOptions={{ headerShown: false }}>
          <AnyStack.Screen name="Welcome" component={WelcomeScreen} />
          <AnyStack.Screen name="SignUp" component={SignUpScreen} />
          <AnyStack.Screen name="AppTabs" component={AppTabs} />
        </AnyStack.Navigator>
      </NavigationContainer>
    </I18nextProvider>
  );
}

const styles = StyleSheet.create({
});