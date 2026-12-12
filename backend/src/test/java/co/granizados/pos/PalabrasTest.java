package co.granizados.pos;

import static org.assertj.core.api.Assertions.assertThat;

import co.granizados.pos.comun.Palabras;
import org.junit.jupiter.api.Test;

/** Los textos del servidor no le hablan de granizados a un negocio de otra cosa. */
class PalabrasTest {

    @Test
    void enGranizadosYSinPerfilQuedaIgual() {
        String texto = "Cada granizado y cada sabor";
        assertThat(Palabras.neutral(null, texto)).isEqualTo(texto);
        assertThat(Palabras.neutral("", texto)).isEqualTo(texto);
        assertThat(Palabras.neutral("{\"nombre\":\"X\",\"rubro\":\"granizados\"}", texto)).isEqualTo(texto);
    }

    @Test
    void enOtroRubroDiceProducto() {
        String perfil = "{\"nombre\":\"Ana\",\"rubro\":\"artesanias\"}";
        assertThat(Palabras.neutral(perfil, "Granizados de regalo: 1 granizado por sabor, los sabores"))
                .isEqualTo("Productos de regalo: 1 producto por producto, los productos");
    }
}
