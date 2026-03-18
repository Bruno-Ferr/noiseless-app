import { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, StyleSheet, View, Dimensions } from "react-native";

const { width, height } = Dimensions.get("window");

export default function CosmicBackground() {
  // Três grupos de animação dessincronizados para o piscar das estrelas
  const twinkle1 = useRef(new Animated.Value(0.3)).current;
  const twinkle2 = useRef(new Animated.Value(0.2)).current;
  const twinkle3 = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const createTwinkle = (animValue: Animated.Value, duration: number, minVal: number) => {
      return Animated.loop(
        Animated.sequence([
          Animated.timing(animValue, {
            toValue: 1, // Brilho máximo
            duration: duration,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(animValue, {
            toValue: minVal, // Brilho mínimo
            duration: duration * 1.5,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      );
    };

    createTwinkle(twinkle1, 2000, 0.2).start();
    createTwinkle(twinkle2, 3500, 0.1).start();
    createTwinkle(twinkle3, 1500, 0.3).start();
  }, [twinkle1, twinkle2, twinkle3]);

  // Gerando um campo estelar denso (250+ estrelas)
  const stars = useMemo(() => {
    return Array.from({ length: 280 }).map((_, index) => {
      const x = Math.random() * 100;
      const y = Math.random() * 100;
      // Maioria ultra-pequena, algumas poucas médias/brilhantes
      const sizeRandom = Math.random();
      const size = sizeRandom > 0.98 ? 3 : sizeRandom > 0.85 ? 2 : 1;
      
      // Associa a estrela a um dos grupos de animação
      const animationGroup = index % 4; 

      return { id: index, x, y, size, animationGroup };
    });
  }, []);

  return (
    <View style={[StyleSheet.absoluteFill, styles.container]} pointerEvents="none">
      
      {/* CAMADA 1: ESTRUTURA DE POEIRA (Simulando Nebulosa Profunda e Espiral) */}
      <View style={styles.deepVioletCloud} />
      <View style={styles.deepCyanCloud} />
      <View style={styles.darkDustLane} />

      {/* CAMADA 2: O CAMPO ESTELAR DENSO */}
      {stars.map((star) => {
        const isAnimated = star.animationGroup !== 3;
        const opacityAnim = 
          star.animationGroup === 0 ? twinkle1 :
          star.animationGroup === 1 ? twinkle2 :
          star.animationGroup === 2 ? twinkle3 : 0.4; // Grupo 3 é estático para dar profundidade

        const StarView = isAnimated ? Animated.View : View;

        return (
          <StarView
            key={star.id}
            style={[
              styles.star,
              {
                left: `${star.x}%`,
                top: `${star.y}%`,
                width: star.size,
                height: star.size,
                opacity: opacityAnim,
                // Glow nas estrelas maiores
                shadowColor: star.size > 1 ? "#FFF" : "transparent",
                shadowOffset: { width: 0, height: 0 },
                shadowOpacity: star.size > 1 ? 0.9 : 0,
                shadowRadius: star.size * 2, // Maior blur para glow realista
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#010103", // Fundo preto absoluto de deep space
    overflow: "hidden",
  },
  // Simulando Braço Espiral e Nebulosa Profunda (Sobreposições Sombrias e Sutis)
  deepVioletCloud: {
    position: "absolute",
    width: width * 1.8,
    height: height * 0.7,
    backgroundColor: "rgba(60, 2, 80, 0.06)", // Violeta super profundo e transparente
    top: "15%",
    left: "-40%",
    transform: [{ rotate: "-40deg" }],
    borderRadius: 999, // Arredondado sutilmente
  },
  deepCyanCloud: {
    position: "absolute",
    width: width * 2,
    height: height * 0.9,
    backgroundColor: "rgba(0, 40, 50, 0.05)", // Ciano/Verde sutil e sombrio
    top: "5%",
    left: "-50%",
    transform: [{ rotate: "-25deg" }],
    borderRadius: 999,
  },
  darkDustLane: {
    position: "absolute",
    width: width * 1.5,
    height: height * 0.25,
    backgroundColor: "rgba(0, 0, 0, 0.25)", // Faixa de poeira que bloqueia luz
    top: "35%",
    left: "-25%",
    transform: [{ rotate: "-35deg" }],
    borderRadius: 999,
  },
  star: {
    position: "absolute",
    backgroundColor: "#FFFFFF",
    borderRadius: 999,
  },
});