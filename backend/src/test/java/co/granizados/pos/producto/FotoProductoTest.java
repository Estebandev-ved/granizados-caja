package co.granizados.pos.producto;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import co.granizados.pos.PruebaIntegracion;
import co.granizados.pos.comun.NoEncontradoException;
import co.granizados.pos.negocio.TenantContext;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class FotoProductoTest extends PruebaIntegracion {

    /** Un PNG de 1×1. */
    private static final String PNG = "data:image/png;base64,"
            + "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

    @Autowired
    ProductoFotoService fotos;

    @Autowired
    ProductoService productos;

    private Long foto(long id) {
        return jdbc.queryForObject("select foto from producto where id = ?", Long.class, id);
    }

    @Test
    void seGuardaSeLeeYSeQuita() {
        long id = idDe("Smirnoff");
        assertThat(fotos.leer(id)).isNull();

        fotos.guardar(id, PNG);
        assertThat(fotos.leer(id)).isEqualTo(PNG);
        assertThat(foto(id)).isNotNull();
        assertThat(productos.todos()).filteredOn(p -> p.id() == id).extracting(ProductoDto::foto).containsExactly(foto(id));

        fotos.guardar(id, PNG); // otra foto reemplaza, no suma
        assertThat(jdbc.queryForObject("select count(*) from producto_foto", Integer.class)).isEqualTo(1);

        fotos.quitar(id);
        assertThat(fotos.leer(id)).isNull();
        assertThat(foto(id)).isNull();
    }

    @Test
    void soloFotosDeVerdadYPequenas() {
        long id = idDe("Smirnoff");
        assertThatThrownBy(() -> fotos.guardar(id, "data:image/svg+xml;base64,PHN2Zz4=")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> fotos.guardar(id, "hola")).isInstanceOf(IllegalArgumentException.class);
        String enorme = "data:image/png;base64," + "A".repeat(280_000);
        assertThatThrownBy(() -> fotos.guardar(id, enorme)).isInstanceOf(IllegalArgumentException.class);
        assertThat(foto(id)).isNull();
    }

    @Test
    void otroNegocioNoVeNiCambiaLaFoto() {
        long id = idDe("Smirnoff");
        fotos.guardar(id, PNG);

        TenantContext.poner(2L);
        assertThat(fotos.leer(id)).isNull();
        assertThatThrownBy(() -> fotos.guardar(id, PNG)).isInstanceOf(NoEncontradoException.class);
        assertThatThrownBy(() -> fotos.quitar(id)).isInstanceOf(NoEncontradoException.class);
        TenantContext.limpiar();

        assertThat(fotos.leer(id)).isEqualTo(PNG);
    }
}
