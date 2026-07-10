import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../store/authStore';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { Colors } from '../constants/theme';

// Root index — redirects to appropriate screen based on auth state
export default function Index() {
  const router = useRouter();
  const { isAuthenticated, loading, user } = useAuthStore();

  useEffect(() => {
    if (loading) return;
    if (!isAuthenticated) {
      router.replace('/(auth)/login');
      return;
    }
    if (user?.role === 'admin') {
      router.replace('/admin');
    } else if (user?.role === 'restaurant') {
      router.replace('/restaurant-dashboard');
    } else if (user?.role === 'delivery') {
      router.replace('/(rider)');
    } else {
      router.replace('/(customer)/home');
    }
  }, [isAuthenticated, loading, user]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={Colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.background },
});
