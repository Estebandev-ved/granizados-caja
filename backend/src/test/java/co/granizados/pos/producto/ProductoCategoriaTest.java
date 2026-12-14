package co.granizados.pos.producto;

import static org.assertj.core.api.Assertions.assertThat;

import co.granizados.pos.PruebaIntegracion;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class ProductoCategoriaTest extends PruebaIntegracion {

    @Autowired
    ProductoService productos;

    private ProductoService.DatosProducto datos(String sabor, String categoria) {
        return new ProductoService.DatosProducto(sabor, TipoProducto.NORMAL, 3000, null, 2, null, null, categoria, null, null);
    }

    @Test
    void laCategoriaSeGuardaSinEspacios() {
        var creado = productos.crear(datos("Pan de bono", "  Panadería "));

        assertThat(creado.categoria()).isEqualTo("Panadería");
        assertThat(productos.todos()).filteredOn(p -> p.id().equals(creado.id()))
                .extracting(ProductoDto::categoria).containsExactly("Panadería");
    }

    @Test
    void sinCategoriaQuedaVacia() {
        assertThat(productos.crear(datos("Tinto", null)).categoria()).isNull();
        assertThat(productos.crear(datos("Aromática", "   ")).categoria()).isNull();
    }

    @Test
    void editarSinMandarlaNoLaBorraYEnBlancoSi() {
        var creado = productos.crear(datos("Capuchino", "Bebidas calientes"));

        // Un celular sin actualizar no manda el campo: no puede borrar lo que el dueño puso
        var igual = productos.editar(creado.id(), datos("Capuchino", null));
        assertThat(igual.categoria()).isEqualTo("Bebidas calientes");

        var cambiada = productos.editar(creado.id(), datos("Capuchino", "Bebidas"));
        assertThat(cambiada.categoria()).isEqualTo("Bebidas");

        var quitada = productos.editar(creado.id(), datos("Capuchino", ""));
        assertThat(quitada.categoria()).isNull();
    }
}
